#!/usr/bin/env node
/**
 * Refresh .search/index.json for paths changed in the last commit (or --paths).
 * Never calls a model.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { updateIndex } from "../search/update.js";
import { filterIndexedPaths } from "../search/index.js";

function parseArgs(argv) {
  const out = { dir: null, paths: [] };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--dir" && argv[i + 1]) {
      out.dir = argv[++i];
    } else if (argv[i] === "--paths" && argv[i + 1]) {
      out.paths.push(...argv[++i].split(",").map((p) => p.trim()).filter(Boolean));
    }
  }
  return out;
}

const args = parseArgs(process.argv);
if (!args.dir) {
  process.stderr.write("refresh-search-index: --dir <checkout> is required\n");
  process.exit(2);
}

const checkoutDir = path.resolve(args.dir);
const indexPath = path.join(checkoutDir, ".search/index.json");

if (!fs.existsSync(indexPath)) {
  process.stderr.write(
    `refresh-search-index: missing ${indexPath} — run build-search-index first\n`
  );
  process.exit(1);
}

let changedPaths = args.paths;
if (changedPaths.length === 0) {
  const r = spawnSync(
    "git",
    ["diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"],
    { cwd: checkoutDir, encoding: "utf8" }
  );
  if (r.status !== 0) {
    process.stderr.write(`refresh-search-index: git failed: ${r.stderr}\n`);
    process.exit(1);
  }
  changedPaths = r.stdout.split("\n").map((l) => l.trim()).filter(Boolean);
}

const indexed = filterIndexedPaths(changedPaths);
if (indexed.length === 0) {
  process.stdout.write("refresh-search-index: no indexed paths in this commit\n");
  process.exit(0);
}

const index = JSON.parse(fs.readFileSync(indexPath, "utf8"));
const next = updateIndex(index, checkoutDir, indexed);
fs.writeFileSync(indexPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
process.stdout.write(
  `refresh-search-index: updated ${indexed.length} path(s) in ${indexPath}\n`
);