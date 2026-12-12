import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { findStoryEpubPath } from "./extract.js";

test("findStoryEpubPath skips retired Lone Star Sails exports even when newer", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tn-story-"));
  const dir = path.join(tmp, "book1", "manuscript");
  fs.mkdirSync(dir, { recursive: true });
  const retired = path.join(dir, "Lone Star Sails_ The Call of the Gulf-R2PTx9e9ve.epub");
  const current = path.join(dir, "The Call of the Bay-EID3hjpPrC.epub");
  fs.writeFileSync(retired, "old");
  fs.writeFileSync(current, "atticus");
  const nowSec = Date.now() / 1000;
  fs.utimesSync(retired, nowSec, nowSec);
  fs.utimesSync(current, nowSec - 86400, nowSec - 86400);
  assert.equal(
    findStoryEpubPath(tmp),
    "book1/manuscript/The Call of the Bay-EID3hjpPrC.epub"
  );
  fs.rmSync(tmp, { recursive: true, force: true });
});