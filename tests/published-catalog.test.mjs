import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogFiles } from '../scripts/publish-catalog.mjs';
import { restoreCatalog } from '../src/domain/published-catalog.js';

const data = {
  reports: [{ title: '今日快报' }],
  changeBatches: ['11-29', '12-01', '12-30'].map(day => ({
    batchId: day, recordedAt: '2026-' + day, checks: [{ note: '核'.repeat(200) }],
  })),
};

test('小目录保持单文件，历史分卷按月还原并保留最新批次', async () => {
  const single = catalogFiles(data);
  assert.equal(single.size, 1);
  assert.deepEqual(await restoreCatalog(JSON.parse(single.get('catalog.json'))), data);
  const files = catalogFiles(data, 1100);
  assert.equal(files.size, 3);
  for (const body of files.values()) assert.ok(Buffer.byteLength(body) <= 1100);
  const read = name => JSON.parse(files.get(name));
  const main = read('catalog.json');
  assert.deepEqual(main.changeBatches.at(-1), data.changeBatches.at(-1));
  assert.deepEqual(await restoreCatalog(main, read), data);
  assert.throws(() => catalogFiles(data, 600), /超过/);
});

test('分卷缺失、重复、多余、格式错误或路径越界时中止', async () => {
  const files = catalogFiles(data, 1100);
  const read = name => JSON.parse(files.get(name));
  const main = read('catalog.json');
  await assert.rejects(restoreCatalog(main, () => ({})), /缺少/);
  await assert.rejects(restoreCatalog(main, () => ({ bad: null })), /无效/);
  await assert.rejects(restoreCatalog(main, () => ({ a: [] })), /重复/);
  await assert.rejects(restoreCatalog(main, name => ({ ...read(name), [name]: [] })), /不一致/);
  await assert.rejects(restoreCatalog({ ...main, checkArchives: ['../x.json'] }, read), /文件名/);
});
