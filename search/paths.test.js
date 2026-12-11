import { test } from "node:test";
import assert from "node:assert/strict";
import { filterIndexedPaths } from "./paths.js";

test("filterIndexedPaths keeps bible and manuscript, drops archive subfolder", () => {
  const changed = [
    "series/bible/people/walker-jim.md",
    "book1/manuscript/The Call.epub",
    "book1/manuscript/archive-gunfire-title/old.epub",
    "book1/kickstarter/foo.md",
    "README.md",
    ".search/index.json",
  ];
  const out = filterIndexedPaths(changed);
  assert.deepEqual(out, [
    "series/bible/people/walker-jim.md",
    "book1/manuscript/The Call.epub",
    "book1/kickstarter/foo.md",
  ]);
});