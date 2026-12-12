import {
  countMatchingTerms,
  recordMatchOpts,
  recordSearchText,
  relevanceScore,
  significantTerms,
} from "./match.js";

/** @typedef {'entity'|'endnote'|'chapter'|'passage'} SearchKind */

/** @type {Record<SearchKind, number>} */
export const KIND_ORDER = {
  entity: 0,
  endnote: 1,
  chapter: 2,
  passage: 3,
};

/**
 * @param {{ kind: SearchKind, order?: number, rank?: number, title?: string, text?: string, path?: string }} a
 * @param {{ kind: SearchKind, order?: number, rank?: number, title?: string, text?: string, path?: string }} b
 * @param {string[]} [terms]
 */
function termMatchCount(record, terms) {
  const text = recordSearchText(record);
  return countMatchingTerms(text, terms, recordMatchOpts(record));
}

function activeMatchTerms(terms) {
  return significantTerms(terms);
}

export function compareRecords(a, b, terms = []) {
  const active = activeMatchTerms(terms);
  if (active.length > 0) {
    const ca = termMatchCount(a, active);
    const cb = termMatchCount(b, active);
    if (ca !== cb) {
      return cb - ca;
    }
    const sa = relevanceScore(a, active);
    const sb = relevanceScore(b, active);
    if (sa !== sb) {
      return sb - sa;
    }
  }
  const ka = KIND_ORDER[a.kind] ?? 9;
  const kb = KIND_ORDER[b.kind] ?? 9;
  if (ka !== kb) {
    return ka - kb;
  }
  const ra = a.rank ?? Number.MAX_SAFE_INTEGER;
  const rb = b.rank ?? Number.MAX_SAFE_INTEGER;
  if (ra !== rb) {
    return ra - rb;
  }
  const oa = a.order ?? 0;
  const ob = b.order ?? 0;
  if (oa !== ob) {
    return oa - ob;
  }
  return String(a.title ?? "").localeCompare(String(b.title ?? ""));
}