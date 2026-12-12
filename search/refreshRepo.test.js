import { test } from "node:test";
import assert from "node:assert/strict";
import { dropLooseManuscriptRecords, isLooseManuscriptFile } from "./refreshRepo.js";

test("isLooseManuscriptFile matches only loose epub in manuscript root", () => {
  assert.equal(
    isLooseManuscriptFile("book1/manuscript/The Call.epub", "book1"),
    true
  );
  assert.equal(
    isLooseManuscriptFile("book1/manuscript/lone-star-sails/x.epub", "book1"),
    false
  );
  assert.equal(isLooseManuscriptFile("book1/kickstarter/x.md", "book1"), false);
});

test("dropLooseManuscriptRecords keeps only the current story path", () => {
  const index = {
    records: [
      { path: "book1/manuscript/old.epub", id: "a" },
      { path: "book1/manuscript/new.epub", id: "b" },
      { path: "series/bible/people/jim.md", id: "c" },
    ],
  };
  const next = dropLooseManuscriptRecords(index, "book1", "book1/manuscript/new.epub");
  assert.deepEqual(
    next.records.map((r) => r.path),
    ["book1/manuscript/new.epub", "series/bible/people/jim.md"]
  );
});