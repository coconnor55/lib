import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { updateIndex } from "./update.js";

test("update replaces one path and drops rank", () => {
  const checkoutDir = fs.mkdtempSync(path.join(os.tmpdir(), "lib-search-"));
  const peopleDir = path.join(checkoutDir, "series/bible/people");
  fs.mkdirSync(peopleDir, { recursive: true });
  fs.writeFileSync(path.join(peopleDir, "keep.md"), "# Keep\nunchanged");
  fs.writeFileSync(path.join(peopleDir, "change.md"), "# New\nupdated body");

  const index = {
    libraryVersion: "0.1.0",
    records: [
      {
        id: "a",
        kind: "entity",
        group: "primary",
        path: "series/bible/people/keep.md",
        title: "Keep",
        text: "unchanged",
        rank: 5,
      },
      {
        id: "b",
        kind: "entity",
        group: "primary",
        path: "series/bible/people/change.md",
        title: "Old",
        text: "old body",
        rank: 2,
      },
    ],
  };
  const next = updateIndex(index, checkoutDir, ["series/bible/people/change.md"]);
  const keep = next.records.find((r) => r.path === "series/bible/people/keep.md");
  const changed = next.records.filter((r) => r.path === "series/bible/people/change.md");
  assert.equal(keep?.rank, 5);
  assert.equal(changed.length, 1);
  assert.equal(changed[0].rank, undefined);
  assert.equal(changed[0].source, "update");
  assert.match(changed[0].text, /updated body/);
  fs.rmSync(checkoutDir, { recursive: true, force: true });
});