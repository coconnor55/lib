import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import { extractCheckout } from "./extract.js";
import { query } from "./query.js";

const LIB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEXASNAVY = path.resolve(LIB_ROOT, "..", "texasnavy");
const HAS_CORPUS = fs.existsSync(
  path.join(TEXASNAVY, "book1/manuscript/The Call of the Bay-EID3hjpPrC.epub")
);

test("texasnavy integration: Jim Walker marque ordering", { skip: !HAS_CORPUS }, () => {
  const index = extractCheckout(TEXASNAVY);
  assert.ok(index.storyFile?.path.includes("EID3hjpPrC.epub"));
  const result = query(index, ["Jim", "Walker", "marque"], { pageSize: 30 });
  const kinds = result.hits.map((h) => h.kind);
  const firstEntity = kinds.indexOf("entity");
  const firstEndnote = kinds.indexOf("endnote");
  const firstPassage = kinds.indexOf("passage");
  assert.ok(firstEntity >= 0);
  assert.ok(firstEndnote >= 0);
  assert.ok(firstPassage >= 0);
  assert.ok(firstEntity < firstEndnote);
  assert.ok(firstEndnote < firstPassage);
  const parchment = result.hits.find(
    (h) =>
      h.kind === "passage" &&
      /read out to the ship's company/i.test(h.text) &&
      !/walker/i.test(h.text)
  );
  assert.equal(parchment, undefined);
});