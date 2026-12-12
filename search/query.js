import {
  countMatchingTerms,
  recordMatchOpts,
  recordSearchText,
  significantTerms,
} from "./match.js";
import { compareRecords } from "./sort.js";

const DEFAULT_PAGE_SIZE = 20;

/**
 * @typedef {'primary'|'kickstarter'|'conversations'|'other'} SearchGroup
 */

/**
 * @param {object} index
 * @param {string[]} terms
 * @param {{ page?: number, pageSize?: number, include?: Partial<Record<SearchGroup, boolean>> }} [options]
 */
export function query(index, terms, options = {}) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.max(1, options.pageSize ?? DEFAULT_PAGE_SIZE);
  const include = {
    primary: true,
    kickstarter: false,
    conversations: false,
    other: false,
    ...options.include,
  };

  const termList = significantTerms(terms.map((x) => x.trim()).filter(Boolean));
  if (termList.length === 0) {
    return {
      libraryVersion: index?.libraryVersion ?? "0.0.0",
      elapsedSeconds: 0,
      terms,
      page,
      pageSize,
      total: 0,
      hasMore: false,
      hits: [],
    };
  }

  const records = index?.records ?? [];
  const matched = [];

  for (const record of records) {
    const group = record.group ?? "other";
    if (!include[group]) {
      continue;
    }
    const text = recordSearchText(record);
    const matchCount = countMatchingTerms(
      text,
      termList,
      recordMatchOpts(record)
    );
    if (matchCount === 0) {
      continue;
    }
    matched.push(record);
  }

  matched.sort((a, b) => compareRecords(a, b, terms));

  const total = matched.length;
  const start = (page - 1) * pageSize;
  const hits = matched.slice(start, start + pageSize);
  const hasMore = start + pageSize < total;

  const started = performance.now();
  const elapsedMs = performance.now() - started;

  return {
    libraryVersion: index?.libraryVersion ?? "0.0.0",
    elapsedSeconds: Number((elapsedMs / 1000).toFixed(3)),
    terms,
    page,
    pageSize,
    total,
    hasMore,
    hits,
  };
}