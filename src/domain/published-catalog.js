// Also accepts the original single-file catalog used locally and by older releases.
export async function restoreCatalog(data, readAsset) {
  if (!Object.hasOwn(data, "checkArchives")) return data;
  const { checkArchives, ...catalog } = data;
  const checks = new Map();
  for (const file of checkArchives) {
    if (!/^checks-\d{4}-\d{2}-[a-f0-9]{16}\.json$/.test(file)) throw new Error("核查记录文件名无效");
    for (const [id, rows] of Object.entries(await readAsset(file))) {
      if (!Array.isArray(rows) || checks.has(id)) throw new Error(`核查记录无效或重复 ${id}`);
      checks.set(id, rows);
    }
  }
  catalog.changeBatches = catalog.changeBatches.map(batch => {
    if (Array.isArray(batch.checks)) return batch;
    const rows = checks.get(batch.batchId);
    if (!rows) throw new Error(`缺少核查记录 ${batch.batchId}`);
    checks.delete(batch.batchId);
    return { ...batch, checks: rows };
  });
  if (checks.size) throw new Error("核查记录与目录批次不一致");
  return catalog;
}
