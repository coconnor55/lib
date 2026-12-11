#!/usr/bin/env node
/**
 * One-time AI-capable index build. updateIndex and extract never call a model.
 *
 * Usage:
 *   node scripts/build-search-index.mjs --dir /path/to/texasnavy
 *   node scripts/build-search-index.mjs --dir /path/to/texasnavy --force
 *   node scripts/build-search-index.mjs --dir /path/to/texasnavy --with-ai
 */
import fs from "node:fs";
import path from "node:path";
import { extractCheckout } from "../search/extract.js";
import { LIBRARY_VERSION } from "../search/version.js";

function parseArgs(argv) {
  const out = { dir: null, force: false, withAi: false };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--dir" && argv[i + 1]) {
      out.dir = argv[++i];
    } else if (argv[i] === "--force") {
      out.force = true;
    } else if (argv[i] === "--with-ai") {
      out.withAi = true;
    }
  }
  return out;
}

/**
 * Optional rank pass. Not wired to a host model in this repo.
 * @param {object[]} records
 */
async function applyAiRanks(records) {
  if (process.env.LIB_SEARCH_RANK_HOOK) {
    const mod = await import(process.env.LIB_SEARCH_RANK_HOOK);
    if (typeof mod.rankRecords === "function") {
      return mod.rankRecords(records);
    }
  }
  throw new Error(
    "lib build-search-index: --with-ai requires LIB_SEARCH_RANK_HOOK pointing at a module that exports rankRecords(records)"
  );
}

const args = parseArgs(process.argv);
if (!args.dir) {
  process.stderr.write(
    "build-search-index: --dir <checkout> is required\n"
  );
  process.exit(2);
}

const checkoutDir = path.resolve(args.dir);
const searchDir = path.join(checkoutDir, ".search");
const indexPath = path.join(searchDir, "index.json");

if (fs.existsSync(indexPath) && !args.force) {
  process.stderr.write(
    `build-search-index: ${indexPath} already exists (use --force to replace)\n`
  );
  process.exit(1);
}

const extracted = extractCheckout(checkoutDir);
/** @type {object} */
let index = {
  ...extracted,
  libraryVersion: LIBRARY_VERSION,
  builtBy: "ai",
  builtAt: new Date().toISOString(),
};

if (args.withAi) {
  index.records = await applyAiRanks(index.records);
} else {
  index.records = index.records.map((r) => {
    const { rank: _r, ...rest } = r;
    return rest;
  });
}

fs.mkdirSync(searchDir, { recursive: true });
fs.writeFileSync(indexPath, `${JSON.stringify(index, null, 2)}\n`, "utf8");
process.stdout.write(`build-search-index: wrote ${indexPath} (${index.records.length} records)\n`);