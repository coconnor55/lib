import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const INDEX = new URL("../log/index.js", import.meta.url).href;
const NODE = new URL("../log/node.js", import.meta.url).href;

function runChild(body) {
  const code = `
    import { createLogger } from ${JSON.stringify(INDEX)};
    import { installNodeErrorCapture } from ${JSON.stringify(NODE)};
    installNodeErrorCapture(createLogger({ service: "svc", version: "1.2.3" }));
    ${body}
  `;
  return spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
}

function errorLines(stderr) {
  return stderr
    .split("\n")
    .filter((s) => s.startsWith("{"))
    .map((s) => JSON.parse(s))
    .filter((line) => line.level === "error");
}

test("uncaught exception logs one JSON error line and the process still crashes", () => {
  const result = runChild(`setTimeout(() => { throw new Error("boom"); });`);
  const lines = errorLines(result.stderr);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].message, "v1.2.3-uncaughtException: boom");
  assert.equal(lines[0].error.message, "boom");
  assert.notEqual(result.status, 0);
});

test("unhandled rejection logs one JSON error line and the process still crashes", () => {
  const result = runChild(`Promise.reject(new Error("nope"));`);
  const lines = errorLines(result.stderr);
  assert.equal(lines.length, 1);
  assert.match(lines[0].message, /^v1\.2\.3-unhandledRejection: nope$/);
  assert.notEqual(result.status, 0);
});

test("stdout stays empty for error lines", () => {
  const result = runChild(`setTimeout(() => { throw new Error("boom"); });`);
  assert.equal(result.stdout, "");
});
