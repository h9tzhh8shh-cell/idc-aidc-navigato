import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decorateSources, filterSources, filterReports, readQuery, writeQuery, normalizeFilters, matchesRegion } from '../src/catalog.js';
import { groupSources, documentKinds, matchesKinds } from '../src/domain/source-browser.js';
import { comparablePeers } from '../src/domain/company-dashboard.js';

const media='cls-industry', platform='sina-finance', official='miit-green-compute';
const records=[
  [media,'media'],[platform,'media'],['36kr-industry','media'],[official,'government']
].map(([id,sourceType])=>({id,name:id,sourceType,regions:['中国'],categoryIds:['industry'],visibility:'active'}));
const doc = (id,sourceId,kind='news',options={})=>({
  id,sourceId,kind,title:id,regions:['中国'],primaryCategoryId:'industry',visibility:'active',
  publishedAt:'2026-01-01',...options,
});
const reports=[
  doc('政策',media,'policy'),doc('财经新闻',media),doc('转载',platform,'news',{originalPublisher:media,publishedAt:'2026-01-02'}),
  doc('公告',platform,'disclosure'),doc('政府新闻',official),doc('历史记录',media,'news',{visibility:'archived'}),
];
const sources=decorateSources({sources:records,reports,companies:[]});
const list=filters=>filterReports(reports,sources,filters);
const ids=items=>items.map(x=>x.id);

test('media is a publisher category including outlets without current news',()=>{
  const filters={sourceTypes:['media']};
  assert.deepEqual(ids(filterSources(sources,filters)),[media,platform,'36kr-industry']);
  assert.deepEqual(ids(list(filters)),['转载','政策','财经新闻','公告']);
  assert.deepEqual(ids(list({...filters,types:['news']})),['转载','财经新闻']);
  assert.ok(ids(list({types:['news']})).includes('政府新闻'));
});
test('source selection uses the catalog host, not the original author or a keyword',()=>{
  assert.deepEqual(ids(list({sourceIds:[media]})),['政策','财经新闻']);
  assert.deepEqual(ids(list({sourceIds:[platform]})),['转载','公告']);
  assert.deepEqual(ids(list({sourceTypes:['government'],sourceIds:[platform]})),[]);
  assert.deepEqual(ids(list({sourceTypes:['media'],q:'政府新闻'})),[]);
});
test('multi-source links survive reload, dates, new filters and deduplication',()=>{
  const q=writeQuery({scope:'all',sourceTypes:['media'],sourceIds:[platform,media,media,'invalid'],dateWindow:'day',asOf:'2026-01-01'},'reports');
  const restored=readQuery(q);
  assert.equal(restored.view,'reports');
  assert.deepEqual(restored.filters.sourceIds,[platform,media]);
  assert.deepEqual(ids(list(restored.filters)),['政策','财经新闻','公告']);
  assert.equal(writeQuery(restored.filters,restored.view),q);
  assert.equal(readQuery(writeQuery({},'sources',null,{company:'sinnet',companyTab:'compare'})).navigation.companyTab,'compare');
});
test('directory counts reflect matching documents and keep unrepresented sources accessible',()=>{
  const {groups,counts}=groupSources(sources,list({types:['news']}),'coverage');
  const group=groups.find(g=>g.id==='media');
  assert.equal(group.items.length,3);
  assert.equal(counts.get(media),1);
  assert.equal(counts.has('36kr-industry'),false);
  assert.equal(group.items.at(-1).id,'36kr-industry');
  assert.ok(documentKinds.some(([,kinds])=>matchesKinds(['regulation','policy'],kinds)));
});
test('overseas includes country-specific records and excludes broad, ambiguous regions',()=>{
  const regions=['澳大利亚','英国','德国','比利时','印度尼西亚','亚太','全球','中国','中国香港'];
  const rows=regions.map(id=>doc(id,platform,'news',{regions:[id]}));
  assert.deepEqual(ids(filterReports(rows,sources,{scope:'overseas'})),regions.slice(0,5));
  assert.deepEqual(ids(filterReports(rows,sources,{scope:'sea'})),['印度尼西亚']);
  assert.ok(matchesRegion(['印度尼西亚'],['印尼']));
  assert.ok(matchesRegion(['比利时'],['欧洲']));
  assert.ok(!matchesRegion(['欧洲'],['德国']));
  assert.deepEqual(normalizeFilters({regions:['印度尼西亚','印尼']}).regions,['印尼']);
});

test('peer comparison reconciles units but cannot pool different periods, currencies or unpublished filings',()=>{
  function report(companyId,value,unit,extra={},publishedAt='2026-10-22') {
    return {id:companyId,publishedAt,visibility:'active',financial:{
      companyId,status:'verified',period:{type:'nine-months',start:'2026-01-01',end:'2026-09-30'},
      profit:{value,unit,currency:'CNY'},...extra
    }};
  }
  const selected=report('A',20,'万元');
  const filings=[selected,report('B',300,'千元'),report('loss',-5000,'元'),
    report('wrong-period',3,'亿元',{period:{type:'quarter',start:'2026-07-01',end:'2026-09-30'}}),
    report('pending',1,'亿元',{status:'pending'}),report('later',4,'亿元',{},'2026-11-20'),
    report('usd',1,'亿元',{profit:{value:1,unit:'亿元',currency:'USD'}})];
  const result=comparablePeers({reports:filings},filings.map(({id})=>({id})),selected,'2026-10-31','profit');
  assert.deepEqual(result.map(item=>[item.company.id,item.value]),[['B',300000],['A',200000],['loss',-5000]]);
});
