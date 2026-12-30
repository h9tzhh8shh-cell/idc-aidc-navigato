import { createHash } from "node:crypto";

const limit = 25 * 1024 * 1024;

// Only the published copy is split. Keep the most recent checks inline.
export function catalogFiles(catalog, maxBytes = limit) {
  const files = new Map();
  const write = (name, json) => {
    if (Buffer.byteLength(json) > maxBytes) throw new Error(`发布文件 ${name} 超过单文件上限`);
    files.set(name, json);
  };
  const full = JSON.stringify(catalog);
  if (Buffer.byteLength(full) <= maxBytes) {
    write("catalog.json", full);
    return files;
  }

  const archives = new Map();
  const batches = catalog.changeBatches.map((batch, index) => {
    if (index === catalog.changeBatches.length - 1) return batch;
    const { checks, ...rest } = batch;
    const month = batch.recordedAt.slice(0, 7);
    if (!archives.has(month)) archives.set(month, {});
    archives.get(month)[batch.batchId] = checks;
    return rest;
  });
  const checkArchives = [];
  for (const [month, checks] of archives) {
    const json = JSON.stringify(checks);
    const hash = createHash("sha256").update(json).digest("hex").slice(0, 16);
    const name = `checks-${month}-${hash}.json`;
    write(name, json);
    checkArchives.push(name);
  }
  write("catalog.json", JSON.stringify({ ...catalog, changeBatches: batches, checkArchives }));
  return files;
}
