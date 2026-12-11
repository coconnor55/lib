/**
 * Default rank hook for build-search-index --with-ai.
 * Assigns rank from kind and spine order only. Does not call a model.
 */
import { KIND_ORDER } from "./sort.js";

/**
 * @param {import("./index.d.ts").SearchRecord[]} records
 * @returns {import("./index.d.ts").SearchRecord[]}
 */
export function rankRecords(records) {
  return records.map((record, index) => ({
    ...record,
    rank: (KIND_ORDER[record.kind] ?? 9) * 1_000_000 + (record.order ?? index),
  }));
}