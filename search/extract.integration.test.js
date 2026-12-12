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
  const jimEntity = result.hits.find(
    (h) => h.kind === "entity" && /walker-jim/i.test(h.path ?? "")
  );
  assert.ok(jimEntity, "Jim Walker entity in results");
  assert.ok(
    result.hits.indexOf(jimEntity) < 5,
    "Jim Walker entity ranks in the top five"
  );
  const parchment = result.hits.find(
    (h) =>
      h.kind === "passage" &&
      /read out to the ship's company/i.test(h.text) &&
      !/walker/i.test(h.text)
  );
  assert.equal(parchment, undefined);
});