import test from 'node:test';
import assert from 'node:assert/strict';
import { decorateSources, filterReports, filterSources, readQuery, writeQuery } from '../src/catalog.js';

const latest = '2026-12-11';
const reports = [null, '2026-12-01', '2026-12-09', '2026-12-11', '2026-12-11', '2026-12-12']
  .map((publishedAt, i) => ({
    id: 'record-' + i, publishedAt, regions: ['中国'], sourceId: 'publisher', visibility: 'active'
  }));
const sources = decorateSources({
  sources:[{id:'publisher', name:'测试机构', categoryIds:[], regions:['中国'], visibility:'active'}],
  companies:[], reports,
});

test('a selected day survives the share link and filters documents without dropping source identities', () => {
  const query = writeQuery({scope:'domestic', dateWindow:'day', asOf:latest},'reports');
  const {filters,view} = readQuery(query);
  assert.equal(view,'reports');
  assert.equal(filters.asOf,latest);
  assert.equal(filters.dateWindow,'day');
  assert.deepEqual(filterReports(reports,sources,filters).map(r=>r.id), ['record-3','record-4']);
  const empty = {...filters,asOf:'2026-12-10'};
  assert.equal(filterReports(reports,sources,empty).length,0);
  assert.equal(filterSources(sources,empty).length,1);
});

test('missing, invalid and future publication dates fall back to all dates with a notice', () => {
  for (const value of ['', '2026-02-29', '2999-01-01']) {
    const result = readQuery('?view=reports&dateWindow=day&asOf='+value);
    assert.equal(result.filters.dateWindow,'all');
    assert.match(result.notice,/日期条件无效/);
  }
});
