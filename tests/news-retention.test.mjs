import test from 'node:test';
import assert from 'node:assert/strict';
import { newsDirectory } from '../src/domain/discovery.js';

test('普通新闻超过两周移除，按北京时间归日，保留同行媒体和事项依据', () => {
  const news = {kind:'news', sourceId:'press', companyIds:[], publishedAt:'2026-11-18'};
  const data = {
    sources:[{id:'press', sourceType:'media'}],
    events:[{milestones:[{primaryEvidenceReportId:'primary', evidenceRefs:[{reportId:'support'}]}]}],
    reports:[
      {...news, id:'expired', verifiedAt:'2026-12-03'},
      {...news, id:'boundary', publishedAtBeijing:'2026-11-19T00:05:00+08:00'},
      {...news, id:'company', companyIds:['xingyun']},
      {...news, id:'primary'}, {...news, id:'support'}, {...news, id:'filing', kind:'disclosure'},
    ],
  };
  const list = asOf => newsDirectory(data,asOf).reports.map(report=>report.id);
  assert.deepEqual(list('2026-12-03'),['boundary','company','primary','support','filing']);
  assert.deepEqual(list('2026-12-04'),['company','primary','support','filing']);
  assert.equal(data.reports.length,6);
});

test('研究报告只展示北京时间含当天的14天，归档引用和其他资料不变', () => {
  const report = {kind:'report', verifiedAt:'2026-12-15', publishedAt:'2026-12-01'};
  const data = {sources:[],events:[],reports:[
    {...report,id:'old'},
    {...report,id:'midnight',publishedAtBeijing:'2026-12-02T04:12:00+08:00'},
    {...report,id:'first',publishedAt:'2026-12-02',kind:'broker-report'},
    {...report,id:'last',publishedAt:'2026-12-15'},
    {...report,id:'future',publishedAt:'2026-12-16'},
    {...report,id:'undated',publishedAt:null},
    {...report,id:'data',kind:'data-release'},
    {...report,id:'policy',kind:'policy'},
    {...report,id:'news',kind:'news'},
  ]};
  const list = asOf => newsDirectory(data,asOf).reports.map(item=>item.id);
  assert.deepEqual(list('2026-12-15'),['midnight','first','last','data','policy','news']);
  assert.deepEqual(list('2026-12-16'),['last','future','data','policy']);
  assert.equal(data.reports.length,9);
});
