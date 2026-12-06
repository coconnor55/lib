export function errorText(value) {
  if (value instanceof Error) {
    return value.message || value.name;
  }
  return String(value);
}

export function newTraceId() {
  const b = globalThis.crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function serializeError(err, seen) {
  if (err == null) {
    return null;
  }
  if (!(err instanceof Error)) {
    return { name: null, message: String(err), stack: null, cause: null };
  }
  seen.add(err);
  const cause = err.cause == null || seen.has(err.cause) ? null : serializeError(err.cause, seen);
  return {
    name: err.name,
    message: err.message,
    stack: typeof err.stack === "string" ? err.stack : null,
    cause,
  };
}

function nonEmpty(value) {
  return typeof value === "string" && value.length > 0;
}

export function createLogger(options) {
  const { service, version, sink, debug } = options ?? {};
  if (!nonEmpty(service)) {
    throw new Error("lib/log createLogger: service is required");
  }
  if (!nonEmpty(version)) {
    throw new Error("lib/log createLogger: version is required");
  }
  const shared = {
    service,
    version,
    sink: sink ?? ((json, line) => console[line.level](json)),
    debug: debug === true,
    listeners: [],
  };
  return make(shared, newTraceId());
}

function make(shared, traceId) {
  function build(level, message, context, err) {
    const line = {
      timestamp: new Date().toISOString(),
      level,
      service: shared.service,
      version: shared.version,
      traceId,
      message,
      context: context ?? {},
      error: serializeError(err, new Set()),
    };
    try {
      return { line, json: JSON.stringify(line) };
    } catch (stringifyError) {
      // FALLBACK (user-approved December 6, 2026): keep the line and its error when context
      // cannot be serialized (cycle, BigInt). Remove if callers must pass serializable context.
      line.context = { unserializable: errorText(stringifyError) };
      return { line, json: JSON.stringify(line) };
    }
  }

  function emit(level, message, context, err, meta) {
    const { line, json } = build(level, message, context, err);
    shared.sink(json, line);
    for (const listener of shared.listeners) {
      try {
        listener(line, meta);
      } catch (listenerError) {
        const warn = build("warn", `lib/log: onLine listener failed: ${errorText(listenerError)}`);
        shared.sink(warn.json, warn.line);
      }
    }
  }

  return {
    error(where, message, context, err) {
      if (!nonEmpty(where) || !nonEmpty(message)) {
        throw new Error("lib/log error: where and message are required");
      }
      emit("error", `v${shared.version}-${where}: ${message}`, context, err, { where, text: message });
    },
    warn: (message, context) => emit("warn", message, context, undefined, null),
    info: (message, context) => emit("info", message, context, undefined, null),
    debug(message, context) {
      if (shared.debug) {
        emit("debug", message, context, undefined, null);
      }
    },
    child({ traceId: childTraceId } = {}) {
      if (!nonEmpty(childTraceId)) {
        throw new Error("lib/log child: traceId is required");
      }
      return make(shared, childTraceId);
    },
    onLine(listener) {
      if (typeof listener !== "function") {
        throw new Error("lib/log onLine: listener must be a function");
      }
      shared.listeners.push(listener);
    },
  };
}
