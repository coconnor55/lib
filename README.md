# lib

Shared code for fleet projects. The first module is `lib/log`, a JSON-line logger with optional browser and Node error capture.

## Install

Install a tagged release as a git dependency:

```sh
npm i github:coconnor55/lib#v0.1.2
```

Pin a tag. Tags never move, so your project changes only when you install a newer tag.

## `lib/log`

Each log call writes one JSON object on one line. A small project needs only the core. Add the browser or Node capture when the project has that runtime.

| Import | Runtime | Use |
|---|---|---|
| `lib/log` | Any | `createLogger`, `newTraceId`, `errorText` |
| `lib/log/browser` | Browser | `installBrowserErrorCapture` |
| `lib/log/node` | Node | `installNodeErrorCapture` |

### Create a logger

Pass your service name and the version from your project's version owner. Both are required, and `createLogger` throws when either is missing or empty.

```js
import { createLogger } from "lib/log";
import { version } from "../package.json";

const log = createLogger({ service: "soundscape", version });

log.info("preset loaded", { preset: "spiral" });
log.warn("audio context resumed late", { ms: 420 });
log.error("tick", "stroke point is not finite", { preset: "spiral" }, err);
```

In Node ESM, read the version with an import attribute:

```js
import pkg from "./package.json" with { type: "json" };

const log = createLogger({ service: "hub", version: pkg.version });
```

### Methods

- `error(where, message, context?, err?)` writes an error line. The message becomes `v<version>-<where>: <message>`. It throws when `where` or `message` is empty.
- `warn(message, context?)`, `info(message, context?)`, and `debug(message, context?)` write lines at that level.
- `debug` lines are off unless you pass `debug: true` to `createLogger`.
- `child({ traceId })` returns a logger with the same settings and a new trace id. Use one child per request on a server.
- `onLine(listener)` calls `listener(line, meta)` after each line is written. On error lines, `meta` is `{ where, text }` without the version tag. On other lines, `meta` is `null`. When a listener throws, the logger writes one `warn` line that starts with `lib/log: onLine listener failed:`.

### Line format

Every line has these keys, in this order:

| Key | Value |
|---|---|
| `timestamp` | ISO-8601 time |
| `level` | `error`, `warn`, `info`, or `debug` |
| `service` | The `service` you passed |
| `version` | The `version` you passed |
| `traceId` | One id per logger. The root logger gets a new UUID v4 at creation. |
| `message` | The message. Error lines carry the version tag. |
| `context` | The object you passed, or `{}`. When it cannot be serialized, it becomes `{ "unserializable": "<reason>" }`. |
| `error` | `{ name, message, stack, cause }` when you passed an error, otherwise `null` |

A sample error line:

```json
{"timestamp":"2026-12-06T17:47:04.630Z","level":"error","service":"soundscape","version":"0.1.38","traceId":"b6cf4641-5476-48d7-a6f3-eac80e3b1d52","message":"v0.1.38-tick: stroke point is not finite","context":{"preset":"spiral"},"error":{"name":"Error","message":"NaN radius","stack":"Error: NaN radius\n    at …","cause":null}}
```

By default, the logger writes each line with `console.error`, `console.warn`, `console.info`, or `console.debug`. To send lines somewhere else, pass `sink: (json, line) => { … }` to `createLogger`.

Do not log secrets, auth tokens, personal data, prompt text, or model output. The logger does not redact.

### Browser capture

```js
import { installBrowserErrorCapture } from "lib/log/browser";

const errors = installBrowserErrorCapture(log, { ringSize: 50, exposeAs: "soundscape" });
```

- Logs window `error` events with `where` set to `window`, and `unhandledrejection` events with `where` set to `promise`.
- Keeps the last `ringSize` error lines (default 50), deduped on source and message. A repeat increases `count`. Every repeat is still logged.
- Returns an accessor. `errors()` returns copies of the entries: `{ at, source, message, count, context }`.
- With `exposeAs`, the accessor is also `window.__<exposeAs>Errors`, so tests can read it. Without `exposeAs`, nothing is added to `window`.

### Node capture

```js
import { installNodeErrorCapture } from "lib/log/node";

installNodeErrorCapture(log);
```

Logs uncaught exceptions and unhandled rejections with `where` set to `uncaughtException` or `unhandledRejection`. Node still crashes with a non-zero exit code.

## `lib/panel`

Browser client for the panel bridge at `ws://127.0.0.1:47800`. No dependencies.

| Import | Use |
|---|---|
| `lib/panel` | `connectPanel`, `DEFAULT_PANEL_URL` |
| `lib/panel/badge` | `mountPanelBadge` |

`connectPanel` sends `hello` on open. The first `sync` (or a reconnect with known values) sends the full `snapshot`; later `sync` calls send only changes. An incoming value is stored before `onValue`, so it is not echoed. A socket close with code 1008 calls `onError` with `{ code: "origin" }`. `mountPanelBadge` draws a `BT-CP` capsule with inline styles.

## Version

`package.json` `version` is the only version. Every shipped change bumps it, and each release gets a `v<version>` tag. See [`repo-change.md`](repo-change.md).

## Test

```sh
npm run build
```

This runs the tier 1 smoke, which runs every test in `test/`. See [`docs/testing.md`](docs/testing.md).
