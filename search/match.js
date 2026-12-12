/**
 * Term matching for repo search. Story passages accept Jim / Walker aliases.
 */

const JIM_ALIASES = /\b(jim|james)\b/i;
const WALKER_ALIAS = /\b(?:mr\.?\s*)?walker\b|\bjames\s+walker\b|\bjim\s+walker\b/i;

/**
 * @param {string} text
 * @param {string} term
 * @param {{ story?: boolean, endnote?: boolean }} [opts]
 */
export function termMatches(text, term, opts = {}) {
  const storyPassage = opts.story === true;
  const endnote = opts.endnote === true;
  const t = term.trim().toLowerCase();
  if (!t) {
    return true;
  }
  const hay = text.toLowerCase();
  if (hay.includes(t)) {
    return true;
  }
  if (!storyPassage) {
    return false;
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
    if (titleLower.includes(term)) {
      score += 1_000;
      if (word.test(title)) {
        score += 2_000;
      }
    }
    if (pathLower.includes(term)) {
      score += 500;
    }
    if (bodyLower.includes(term)) {
      score += 10;
      if (word.test(body)) {
        score += 5;
      }
    }
  }

  return score;
}