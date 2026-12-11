/**
 * Replace index records for explicit paths only. No repo walk, no model.
 */

import { extractPath } from "./extract.js";

/**
 * @param {object} index
 * @param {string} checkoutDir
 * @param {string[]} changedPaths
 */
export function updateIndex(index, checkoutDir, changedPaths) {
  if (!index || !Array.isArray(index.records)) {
    throw new Error("lib/search updateIndex: index.records is required");
  }
  const normalized = changedPaths.map((p) => p.replace(/\\/g, "/"));
  const next = {
    ...index,
    records: [...index.records],
    builtBy: "update",
    builtAt: new Date().toISOString(),
  };

  for (const relPath of normalized) {
    next.records = next.records.filter((r) => r.path !== relPath);
    const fresh = extractPath(checkoutDir, relPath);
    for (const record of fresh) {
      const { rank: _drop, ...rest } = record;
      next.records.push({ ...rest, source: "update" });
    }
  }

  return next;
}