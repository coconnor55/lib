import { test } from "node:test";
import assert from "node:assert/strict";
import { createLogger, newTraceId, errorText } from "../log/index.js";

const KEYS = ["timestamp", "level", "service", "version", "traceId", "message", "context", "error"];

function capture(options = {}) {
  const writes = [];
  const log = createLogger({
    service: "svc",
    version: "1.2.3",
    sink: (json, line) => writes.push({ json, line }),
    ...options,
  });
  return { log, writes };
}

test("line keys are the fixed list in order", () => {
  const { log, writes } = capture();
  log.info("hello", { n: 1 });
  assert.deepEqual(Object.keys(JSON.parse(writes[0].json)), KEYS);
  assert.deepEqual(Object.keys(writes[0].line), KEYS);
});

test("JSON round-trips the line", () => {
  const { log, writes } = capture();
  log.warn("careful", { id: "a" });
  assert.deepEqual(JSON.parse(writes[0].json), writes[0].line);
  assert.equal(writes[0].line.level, "warn");
  assert.deepEqual(writes[0].line.context, { id: "a" });
  assert.equal(writes[0].line.error, null);
});

test("context defaults to {}", () => {
  const { log, writes } = capture();
  log.info("no context");
  assert.deepEqual(writes[0].line.context, {});
});

test("error tag reads v<version>-<where>: <message>", () => {
  const { log, writes } = capture();
  log.error("tick", "boom");
  assert.equal(writes[0].line.message, "v1.2.3-tick: boom");
  assert.equal(writes[0].line.level, "error");
});

test("error throws on empty where or message", () => {
  const { log } = capture();
  assert.throws(() => log.error("", "boom"), /where and message are required/);
  assert.throws(() => log.error("tick", ""), /where and message are required/);
});

test("error serializes cause", () => {
  const { log, writes } = capture();
  const root = new TypeError("root");
  log.error("tick", "boom", {}, new Error("outer", { cause: root }));
  const e = writes[0].line.error;
  assert.equal(e.name, "Error");
  assert.equal(e.message, "outer");
  assert.equal(typeof e.stack, "string");
  assert.equal(e.cause.name, "TypeError");
  assert.equal(e.cause.message, "root");
  assert.equal(e.cause.cause, null);
});

test("error cause cycle ends in null", () => {
  const { log, writes } = capture();
  const a = new Error("a");
  const b = new Error("b", { cause: a });
  a.cause = b;
  log.error("tick", "boom", {}, b);
  const e = writes[0].line.error;
  assert.equal(e.message, "b");
  assert.equal(e.cause.message, "a");
  assert.equal(e.cause.cause, null);
});

test("thrown value that is not an Error", () => {
  const { log, writes } = capture();
  log.error("tick", "boom", {}, "plain string");
  assert.deepEqual(writes[0].line.error, { name: null, message: "plain string", stack: null, cause: null });
});

test("createLogger throws on missing service or version, naming the field", () => {
  assert.throws(() => createLogger({ version: "1.0.0" }), /lib\/log createLogger: service is required/);
  assert.throws(() => createLogger({ service: "svc" }), /lib\/log createLogger: version is required/);
  assert.throws(() => createLogger({ service: "svc", version: "" }), /version is required/);
  assert.throws(() => createLogger(), /service is required/);
});

test("child has its own traceId and shares sink and listeners", () => {
  const { log, writes } = capture();
  const heard = [];
  log.onLine((line) => heard.push(line));
  log.info("root");
  const child = log.child({ traceId: "req-1" });
  child.info("child");
  assert.equal(writes.length, 2);
  assert.equal(writes[1].line.traceId, "req-1");
  assert.notEqual(writes[0].line.traceId, "req-1");
  assert.equal(writes[1].line.service, "svc");
  assert.equal(writes[1].line.version, "1.2.3");
  assert.equal(heard.length, 2);
  assert.throws(() => log.child({ traceId: "" }), /traceId is required/);
});

test("debug is off by default and on with debug: true", () => {
  const off = capture();
  off.log.debug("hidden");
  assert.equal(off.writes.length, 0);
  const on = capture({ debug: true });
  on.log.debug("shown");
  assert.equal(on.writes.length, 1);
  assert.equal(on.writes[0].line.level, "debug");
});

test("listeners get meta on error lines and null on others", () => {
  const { log } = capture();
  const metas = [];
  log.onLine((line, meta) => metas.push(meta));
  log.error("tick", "boom");
  log.info("ok");
  assert.deepEqual(metas, [{ where: "tick", text: "boom" }, null]);
});

test("a throwing listener produces one warn line and the original line is still written", () => {
  const { log, writes } = capture();
  let calls = 0;
  log.onLine(() => {
    calls += 1;
    throw new Error("listener broke");
  });
  log.info("original");
  assert.equal(calls, 1);
  assert.equal(writes.length, 2);
  assert.equal(writes[0].line.message, "original");
  assert.equal(writes[1].line.level, "warn");
  assert.equal(writes[1].line.message, "lib/log: onLine listener failed: listener broke");
});

test("newTraceId matches UUID v4", () => {
  const id = newTraceId();
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(newTraceId(), id);
});

test("unserializable context falls back and keeps the error", () => {
  const { log, writes } = capture();
  const circular = {};
  circular.self = circular;
  log.error("tick", "boom", circular, new Error("kept"));
  const line = JSON.parse(writes[0].json);
  assert.equal(typeof line.context.unserializable, "string");
  assert.equal(line.error.message, "kept");
  log.info("big", { n: 10n });
  assert.equal(typeof JSON.parse(writes[1].json).context.unserializable, "string");
});

test("errorText", () => {
  assert.equal(errorText(new Error("msg")), "msg");
  const named = new RangeError();
  assert.equal(errorText(named), "RangeError");
  assert.equal(errorText(42), "42");
});
