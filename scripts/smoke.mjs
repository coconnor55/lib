#!/usr/bin/env node
/**
 * lib tier-1 smoke — see docs/testing.md
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(label, cmd, args) {
  const result = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`smoke: FAIL at ${label}`);
    process.exit(result.status ?? 1);
  }
}

run("node-test", process.execPath, ["--test", "test/**/*.test.js"]);

console.log("smoke: OK");
