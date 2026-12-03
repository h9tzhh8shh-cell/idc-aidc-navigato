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
