import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createLogger } from "../log/index.js";
import { installBrowserErrorCapture } from "../log/browser.js";

function setup(options) {
  const writes = [];
  const log = createLogger({ service: "svc", version: "1.2.3", sink: (json, line) => writes.push(line) });
  const errors = installBrowserErrorCapture(log, options);
  return { log, writes, errors };
}

function fireError(error, extra = {}) {
  const ev = new Event("error");
  Object.assign(ev, { error, message: error?.message ?? extra.message, filename: "app.js", lineno: 7, ...extra });
  window.dispatchEvent(ev);
}

function fireRejection(reason) {
  const ev = new Event("unhandledrejection");
  Object.assign(ev, { reason });
  window.dispatchEvent(ev);
}

beforeEach(() => {
  globalThis.window = new EventTarget();
});

test("identical errors give one entry with count 3 and three sink writes", () => {
  const { writes, errors } = setup();
  for (let i = 0; i < 3; i += 1) {
    fireError(new Error("boom"));
  }
  assert.equal(writes.length, 3);
  const entries = errors();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].count, 3);
  assert.equal(entries[0].source, "window");
  assert.equal(entries[0].message, "boom");
  assert.deepEqual(entries[0].context, { file: "app.js", line: 7 });
});

test("window error line carries the tag, context, and error", () => {
  const { writes } = setup();
  fireError(new Error("boom"));
  assert.equal(writes[0].message, "v1.2.3-window: boom");
  assert.equal(writes[0].error.message, "boom");
});

test("window error without an Error object uses the event message", () => {
  const { writes, errors } = setup();
  fireError(null, { message: "Script error." });
  assert.equal(writes[0].message, "v1.2.3-window: Script error.");
  assert.equal(writes[0].error, null);
  assert.equal(errors()[0].message, "Script error.");
});

test("unhandled rejection logs with source promise", () => {
  const { writes, errors } = setup();
  fireRejection(new Error("nope"));
  assert.equal(writes[0].message, "v1.2.3-promise: nope");
  assert.equal(errors()[0].source, "promise");
});

test("ringSize 2 drops the oldest entry", () => {
  const { errors } = setup({ ringSize: 2 });
  fireError(new Error("a"));
  fireError(new Error("b"));
  fireError(new Error("c"));
  assert.deepEqual(errors().map((e) => e.message), ["b", "c"]);
});

test("ring holds only error lines", () => {
  const { log, errors } = setup();
  log.info("fine");
  log.warn("hmm");
  log.error("tick", "boom");
  assert.deepEqual(errors().map((e) => e.source), ["tick"]);
});

test("accessor returns copies", () => {
  const { errors } = setup();
  fireError(new Error("boom"));
  errors()[0].count = 99;
  assert.equal(errors()[0].count, 1);
});

test("exposeAs sets window.__<name>Errors; unset exposes nothing", () => {
  const plain = setup();
  assert.deepEqual(Object.keys(window).filter((k) => k.startsWith("__")), []);
  assert.equal(typeof plain.errors, "function");
  globalThis.window = new EventTarget();
  const named = setup({ exposeAs: "soundscape" });
  assert.equal(window.__soundscapeErrors, named.errors);
});

test("invalid options throw", () => {
  assert.throws(() => setup({ ringSize: 0 }), /ringSize must be a positive integer/);
  assert.throws(() => setup({ ringSize: 1.5 }), /ringSize must be a positive integer/);
  assert.throws(() => setup({ exposeAs: "" }), /exposeAs must be a non-empty string/);
});
