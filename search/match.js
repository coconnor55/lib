/**
 * Term matching for repo search. Story passages accept Jim / Walker aliases.
 */

const JIM_ALIASES = /\b(jim|james)\b/i;
const WALKER_ALIAS = /\b(?:mr\.?\s*)?walker\b|\bjames\s+walker\b|\bjim\s+walker\b/i;

/** Dropped from match-count and matching when other terms exist. */
const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "by",
  "with",
  "from",
  "as",
  "is",
  "was",
  "are",
  "be",
  "been",
  "being",
  "have",
  "has",
  "had",
  "do",
  "does",
  "did",
  "not",
  "no",
  "so",
  "if",
  "than",
  "that",
  "this",
  "these",
  "those",
  "it",
  "its",
  "into",
  "over",
]);

/**
 * @param {string} text
 * @param {string} term
 * @param {{ story?: boolean, endnote?: boolean }} [opts]
 */
/**
 * @param {string[]} terms
 * @returns {string[]}
 */
export function significantTerms(terms) {
  const list = terms.map((x) => x.trim().toLowerCase()).filter(Boolean);
  const filtered = list.filter((t) => !STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered : list;
}

/**
 * @param {string} text
 * @param {string} term
 */
function termMatchesAsWord(text, term) {
  const t = term.trim().toLowerCase();
  if (!t) {
    return false;
  }
  const word = new RegExp(`\\b${escapeRegExp(t)}\\b`, "i");
  return word.test(text);
}

export function termMatches(text, term, opts = {}) {
  const storyPassage = opts.story === true;
  const endnote = opts.endnote === true;
  const t = term.trim().toLowerCase();
  if (!t) {
    return true;
  }
  if (termMatchesAsWord(text, t)) {
    return true;
  }
  if (!storyPassage) {
    return false;
  }
  const hay = text.toLowerCase();
  if (hay.includes(t)) {
    return true;
  }
  if (t === "jim" || t === "james") {
    return JIM_ALIASES.test(text);
  }
  if (t === "walker") {
    if (endnote && JIM_ALIASES.test(text)) {
      return true;
    }
    return WALKER_ALIAS.test(text);
  }
  if (t === "jim walker" || t === "james walker") {
    return JIM_ALIASES.test(text) && WALKER_ALIAS.test(text);
  }
  return false;
}

/**
 * @param {string} text
 * @param {string[]} terms
 * @param {{ story?: boolean, endnote?: boolean }} [opts]
 */
export function allTermsMatch(text, terms, opts = {}) {
  const list = terms.map((x) => x.trim()).filter(Boolean);
  if (list.length === 0) {
    return false;
  }
  return list.every((term) => termMatches(text, term, opts));
}

/**
 * @param {string} text
 * @param {string[]} terms
 * @param {{ story?: boolean, endnote?: boolean }} [opts]
 */
export function countMatchingTerms(text, terms, opts = {}) {
  const list = terms.map((x) => x.trim()).filter(Boolean);
  let count = 0;
  for (const term of list) {
    if (termMatches(text, term, opts)) {
      count += 1;
    }
  }
  return count;
}

/**
 * @param {{ title?: string, text?: string, kind?: string }} record
 */
export function recordSearchText(record) {
  return [record.title, record.text].filter(Boolean).join("\n");
}

/**
 * @param {{ kind?: string }} record
 */
export function recordMatchOpts(record) {
  const story =
    record.kind === "passage" ||
    record.kind === "endnote" ||
    record.kind === "chapter";
  return {
    story,
    endnote: record.kind === "endnote",
  };
}

/**
 * @param {string} query
 * @returns {string[]}
 */
export function parseQueryTerms(query) {
  return String(query ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * @param {string} text
 * @param {string} term
 */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Higher scores sort earlier within the same hit kind.
 *
 * @param {{ title?: string, text?: string, path?: string, kind?: string }} record
 * @param {string[]} terms
 */
export function relevanceScore(record, terms) {
  const title = String(record.title ?? "");
  const body = String(record.text ?? "");
  const path = String(record.path ?? "");
  const titleLower = title.toLowerCase();
  const bodyLower = body.toLowerCase();
  const pathLower = path.toLowerCase();
  let score = 0;

  for (const raw of terms) {
    const term = raw.trim().toLowerCase();
    if (!term) {
      continue;
    }
    const word = new RegExp(`\\b${escapeRegExp(term)}\\b`, "i");
    if (word.test(title)) {
      score += 3_000;
    } else if (titleLower.includes(term) && term.length >= 5) {
      score += 500;
    }
    if (word.test(path)) {
      score += 500;
    }
    if (word.test(body)) {
      score += 15;
    } else if (bodyLower.includes(term) && term.length >= 5) {
      score += 3;
    }
  }

  return score;
}