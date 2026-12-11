#!/usr/bin/env node
/**
 * lib tier-2 unit entry — stub from day one (see docs/testing.md).
 * Minimum: run smoke. Grow with unit cases in test/.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(label, cmd, args) {
  const result = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`unit-check: FAIL at ${label}`);
    process.exit(result.status ?? 1);
  }
}

run("smoke", "npm", ["run", "smoke"]);
run("search-query", "node", ["--test", "search/query.test.js"]);
run("search-update", "node", ["--test", "search/update.test.js"]);
run("search-paths", "node", ["--test", "search/paths.test.js"]);
run("search-integration", "node", ["--test", "search/extract.integration.test.js"]);
console.log("unit-check: OK");
