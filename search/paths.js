const INDEXABLE_PREFIXES = [
  "book1/manuscript/",
  "book2/manuscript/",
  "book3/manuscript/",
  "series/bible/people/",
  "series/bible/ships/",
  "series/bible/battles/",
  "series/bible/places/",
  "series/conversations/",
  "series/references/",
  "book1/kickstarter/",
  "book2/kickstarter/",
  "book3/kickstarter/",
];

const BLOCKED = [
  "series/bible/CANON.md",
  "series/bible/story-arcs/",
  "book1/manuscript/archive-gunfire-title/",
  "book1/manuscript/lone-star-sails/",
];

/**
 * @param {string[]} changedPaths repo-relative, forward slashes
 * @returns {string[]}
 */
export function filterIndexedPaths(changedPaths) {
  const out = [];
  for (let rel of changedPaths) {
    rel = rel.replace(/\\/g, "/");
    if (BLOCKED.some((b) => rel === b || rel.startsWith(b))) {
      continue;
    }
    if (rel.endsWith("/.search/index.json")) {
      continue;
    }
    const ok = INDEXABLE_PREFIXES.some(
      (prefix) => rel === prefix.slice(0, -1) || rel.startsWith(prefix)
    );
    if (rel.match(/^book[123]\/manuscript\/[^/]+\.(epub|docx)$/i)) {
      out.push(rel);
      continue;
    }
    if (ok) {
      out.push(rel);
    }
  }
  return [...new Set(out)];
}