export type LogLevel = "error" | "warn" | "info" | "debug";

/** A thrown value in JSON form. A value that is not an `Error` has `name`, `stack`, and `cause` set to `null`. */
export interface LogError {
  name: string | null;
  message: string;
  stack: string | null;
  /** `null` when there is no cause, or when the cause already appears in this chain. */
  cause: LogError | null;
}

/** One log line. `JSON.stringify` writes the keys in this order. */
export interface LogLine {
  /** ISO-8601 time. */
  timestamp: string;
  level: LogLevel;
  service: string;
  version: string;
  traceId: string;
  /** On error lines: `v<version>-<where>: <message>`. */
  message: string;
  /** `{}` when the caller passed none. `{ unserializable: string }` when the context could not be serialized. */
  context: Record<string, unknown>;
  /** `null` when no error was passed, or when `err` is `null` or `undefined`. */
  error: LogError | null;
}

/** Untagged parts of an error line. Never written to the JSON line. */
export interface LogLineMeta {
  where: string;
  text: string;
}

/** Receives the serialized line and the line object. The core calls the sink first, then each listener. The default writes `json` with `console[level]`. */
export type LogSink = (json: string, line: LogLine) => void;

/** `meta` is set on error lines and `null` on other lines. */
export type LogListener = (line: LogLine, meta: LogLineMeta | null) => void;

export interface LoggerOptions {
  /** Required. The service or repo name. */
  service: string;
  /** Required. Read from the repo's version owner. */
  version: string;
  sink?: LogSink;
  /** Writes `debug` lines when `true`. Default `false`. */
  debug?: boolean;
}

export interface Logger {
  /** Throws when `where` or `message` is empty. */
  error(
    where: string,
    message: string,
    context?: Record<string, unknown>,
    err?: unknown,
  ): void;
  warn(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  debug(message: string, context?: Record<string, unknown>): void;
  /** Same service, version, sink, debug, and listeners. Only `traceId` changes. Throws when `traceId` is empty. */
  child(options: { traceId: string }): Logger;
  /** A listener that throws produces one `warn` line through the sink, with message `lib/log: onLine listener failed: <errorText>`. That line does not reach listeners. Throws when `listener` is not a function. */
  onLine(listener: LogListener): void;
}

/** Throws `lib/log createLogger: <field> is required` when `service` or `version` is not a non-empty string. The root logger gets one `newTraceId()` at creation. */
export function createLogger(options: LoggerOptions): Logger;

/** A UUID v4 built from `crypto.getRandomValues`. */
export function newTraceId(): string;

/** `Error` gives `message || name`. Any other value gives `String(value)`. */
export function errorText(value: unknown): string;
