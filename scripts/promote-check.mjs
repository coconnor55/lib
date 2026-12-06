#!/usr/bin/env node
/**
 * lib tier-3 promote entry — stub from day one (see docs/testing.md).
 * Minimum: run smoke. Grow with promote steps when a release needs them.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(label, cmd, args) {
  const result = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`promote-check: FAIL at ${label}`);
    process.exit(result.status ?? 1);
  }
}

run("smoke", "npm", ["run", "smoke"]);
console.log("promote-check: OK (smoke only; no promote steps yet)");
