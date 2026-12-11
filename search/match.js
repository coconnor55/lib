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
 * @param {string} query
 * @returns {string[]}
 */
export function parseQueryTerms(query) {
  return String(query ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}