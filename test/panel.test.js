import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { connectPanel, truncateReadout, DEFAULT_PANEL_URL } from "../panel/index.js";

class FakeSocket extends EventTarget {
  static instances = [];

  constructor(url) {
    super();
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    FakeSocket.instances.push(this);
  }

  send(data) {
    this.sent.push(JSON.parse(data));
  }

  close() {
    this.readyState = 3;
    this.dispatchEvent(new CloseEvent("close", { code: 1000, reason: "" }));
  }

  serverOpen() {
    this.readyState = 1;
    this.dispatchEvent(new Event("open"));
  }

  serverText(object) {
    this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(object) }));
  }

  serverClose(code, reason) {
    this.readyState = 3;
    this.dispatchEvent(new CloseEvent("close", { code, reason }));
  }
}

function logger() {
  const lines = [];
  return {
    lines,
    error(where, message, context) {
      lines.push({ where, message, context });
    },
    warn() {},
    info() {},
    debug() {},
    child() {
      return this;
    },
    onLine() {},
  };
}

const controls = [
  { id: "go", label: "Go", type: "button" },
  { id: "level", label: "Level", type: "slider", min: 0, max: 1 },
  { id: "note", label: "Note", type: "readout" },
];

function start() {
  FakeSocket.instances = [];
  const log = logger();
  const panel = connectPanel({
    project: "panel-test",
    title: "Tests",
    controls,
    logger: log,
    WebSocketImpl: FakeSocket,
  });
  const socket = FakeSocket.instances.at(-1);
  return { panel, socket, log };
}

test("hello on open; first sync sends snapshot", () => {
  const { panel, socket } = start();
  assert.equal(socket.url, DEFAULT_PANEL_URL);
  socket.serverOpen();
  assert.deepEqual(socket.sent, [
    {
      t: "hello",
      project: "panel-test",
      title: "Tests",
      controls,
    },
  ]);
  socket.sent = [];
  panel.sync({ values: { level: 0.5, note: "ok" }, enabled: { level: true, note: true } });
  assert.deepEqual(socket.sent, [
    {
      t: "snapshot",
      values: { level: 0.5, note: "ok" },
      enabled: { level: true, note: true },
    },
  ]);
});

test("sync after snapshot sends only differences", () => {
  const { panel, socket } = start();
  socket.serverOpen();
  panel.sync({ values: { level: 0.5, note: "ok" }, enabled: { level: true, note: true } });
  socket.sent = [];
  panel.sync({ values: { level: 0.5, note: "ok" }, enabled: { level: true, note: false } });
  assert.deepEqual(socket.sent, [{ t: "enabled", id: "note", on: false }]);
});

test("an incoming value is not echoed", () => {
  const { panel, socket } = start();
  socket.serverOpen();
  panel.sync({ values: { level: 0 }, enabled: {} });
  const seen = [];
  panel.onValue((id, v) => seen.push([id, v]));
  socket.serverText({ t: "value", id: "level", v: 0.25 });
  assert.deepEqual(seen, [["level", 0.25]]);
  socket.sent = [];
  panel.sync({ values: { level: 0.25 }, enabled: {} });
  assert.deepEqual(socket.sent, []);
});

test("reconnect fires at 2 s", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { socket } = start();
    socket.serverOpen();
    socket.serverClose(1006, "");
    assert.equal(FakeSocket.instances.length, 1);
    mock.timers.tick(1999);
    assert.equal(FakeSocket.instances.length, 1);
    mock.timers.tick(1);
    assert.equal(FakeSocket.instances.length, 2);
  } finally {
    mock.timers.reset();
  }
});

test("close 1008 reports origin", () => {
  const { panel, socket, log } = start();
  const errors = [];
  panel.onError((error) => errors.push(error));
  socket.serverClose(1008, "origin");
  assert.deepEqual(errors, [{ code: "origin", message: "origin" }]);
  assert.equal(log.lines[0].context.code, "origin");
});

test("pickFile succeeds, cancels, and rejects file errors", async () => {
  const { panel, socket } = start();
  socket.serverOpen();
  const ok = panel.pickFile(["wav"]);
  assert.deepEqual(socket.sent.at(-1), { t: "pick_file", accept: ["wav"] });
  socket.serverText({
    t: "file",
    name: "a.wav",
    size: 3,
    credit: { title: null, artist: null, license: "CC", licenseUrl: null },
  });
  socket.dispatchEvent(new MessageEvent("message", { data: new Uint8Array([1, 2, 3]).buffer }));
  const file = await ok;
  assert.equal(file.name, "a.wav");
  assert.equal(file.credit.license, "CC");
  assert.equal(file.blob.size, 3);

  const cancelled = panel.pickFile(["wav"]);
  socket.serverText({ t: "pick_cancelled" });
  assert.equal(await cancelled, null);

  const failed = panel.pickFile(["wav"]);
  socket.serverText({ t: "error", code: "file_too_large", message: "too big" });
  await assert.rejects(failed, (err) => err.code === "file_too_large");
});

test("readout text is cut at a character boundary", () => {
  const long = "é".repeat(80);
  const cut = truncateReadout(long);
  assert.ok(new TextEncoder().encode(cut).length <= 120);
  assert.ok(cut.endsWith("…"));
  assert.equal(truncateReadout("short"), "short");

  const { panel, socket } = start();
  socket.serverOpen();
  panel.sync({ values: { note: "x" }, enabled: {} });
  socket.sent = [];
  panel.sync({ values: { note: long }, enabled: {} });
  const sent = socket.sent.find((message) => message.id === "note");
  assert.equal(sent.v, cut);
});
