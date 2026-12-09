/** Default bridge URL from the panel protocol. */
export const DEFAULT_PANEL_URL = "ws://127.0.0.1:47800";

const RECONNECT_MS = 2000;
const READOUT_MAX_BYTES = 120;

/**
 * @param {import("./index.d.ts").ConnectPanelOptions} options
 * @returns {import("./index.d.ts").PanelHandle}
 */
export function connectPanel(options) {
  const logger = options.logger;
  const url = options.url ?? DEFAULT_PANEL_URL;
  const WS = options.WebSocketImpl ?? globalThis.WebSocket;
  const types = new Map(options.controls.map((control) => [control.id, control.type]));

  /** @type {Record<string, import("./index.d.ts").PanelValue>} */
  let knownValues = {};
  /** @type {Record<string, boolean>} */
  let knownEnabled = {};
  let openedOnce = false;
  /** False until this socket has sent a full snapshot after its latest `hello`. */
  let snapshotSent = false;
  /** True after this page lost the active seat; used to re-hello when the bridge says absent. */
  let wasTaken = false;

  function sendHelloAndSnapshotIfReady() {
    snapshotSent = false;
    send({
      t: "hello",
      project: options.project,
      title: options.title,
      controls: options.controls,
    });
    if (Object.keys(knownValues).length > 0 || Object.keys(knownEnabled).length > 0) {
      send({ t: "snapshot", values: knownValues, enabled: knownEnabled });
      snapshotSent = true;
    }
  }

  /** @type {((id: string, v: import("./index.d.ts").PanelValue) => void) | null} */
  let onValueFn = null;
  /** @type {((id: string) => void) | null} */
  let onPressFn = null;
  /** @type {((state: import("./index.d.ts").PanelState) => void) | null} */
  let onStateFn = null;
  /** @type {((error: import("./index.d.ts").PanelError) => void) | null} */
  let onErrorFn = null;

  /** @type {WebSocket | null} */
  let socket = null;
  let stopped = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let reconnectTimer = null;
  /** @type {{ resolve: (v: import("./index.d.ts").PanelFileResult | null) => void, reject: (e: Error) => void } | null} */
  let pick = null;
  /** @type {{ name: string, size: number, credit: import("./index.d.ts").PanelCredit | null } | null} */
  let pendingFile = null;

  function emitState(state) {
    onStateFn?.(state);
  }

  function emitError(error) {
    logger.error("panel", error.message, { code: error.code, ids: error.ids });
    onErrorFn?.(error);
  }

  function send(object) {
    if (!socket || socket.readyState !== 1) return;
    socket.send(JSON.stringify(object));
  }

  function failPick(error) {
    if (!pick) return;
    const pending = pick;
    pick = null;
    const err = new Error(error.message);
    err.code = error.code;
    pending.reject(err);
  }

  function handleText(text) {
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }
    if (!message || typeof message !== "object" || typeof message.t !== "string") return;

    if (message.t === "panel" && typeof message.state === "string") {
      if (message.state === "taken") {
        wasTaken = true;
      } else if (message.state === "absent" && wasTaken && socket && socket.readyState === 1) {
        wasTaken = false;
        sendHelloAndSnapshotIfReady();
      } else if (message.state === "responding") {
        wasTaken = false;
      }
      emitState(message.state);
      return;
    }
    if (message.t === "value" && typeof message.id === "string") {
      knownValues = { ...knownValues, [message.id]: message.v };
      onValueFn?.(message.id, message.v);
      return;
    }
    if (message.t === "press" && typeof message.id === "string") {
      onPressFn?.(message.id);
      return;
    }
    if (message.t === "error") {
      const error = {
        code: String(message.code ?? ""),
        message: String(message.message ?? ""),
        ...(Array.isArray(message.ids) ? { ids: message.ids.map(String) } : {}),
      };
      emitError(error);
      if (pick && (error.code === "file_too_large" || error.code === "file_read_failed")) {
        failPick(error);
      }
      return;
    }
    if (message.t === "pick_cancelled") {
      if (pick) {
        const pending = pick;
        pick = null;
        pendingFile = null;
        pending.resolve(null);
      }
      return;
    }
    if (message.t === "file") {
      pendingFile = {
        name: String(message.name ?? ""),
        size: Number(message.size ?? 0),
        credit: message.credit ?? null,
      };
    }
  }

  function handleBinary(data) {
    if (!pendingFile || !pick) return;
    const meta = pendingFile;
    pendingFile = null;
    const pending = pick;
    pick = null;
    const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data);
    pending.resolve({
      name: meta.name,
      blob: new Blob([bytes]),
      credit: meta.credit,
    });
  }

  function scheduleReconnect() {
    if (stopped || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      open();
    }, RECONNECT_MS);
  }

  function open() {
    if (stopped) return;
    socket = new WS(url);
    socket.addEventListener("open", () => {
      openedOnce = true;
      wasTaken = false;
      // Every hello starts a new bridge session; finishLive waits for a snapshot.
      sendHelloAndSnapshotIfReady();
    });
    socket.addEventListener("message", (event) => {
      const data = event.data;
      if (typeof data === "string") handleText(data);
      else if (data instanceof ArrayBuffer) handleBinary(data);
      else if (ArrayBuffer.isView(data)) handleBinary(data.buffer);
      else if (data instanceof Blob) {
        data.arrayBuffer().then(handleBinary);
      }
    });
    socket.addEventListener("close", (event) => {
      socket = null;
      wasTaken = false;
      emitState("disconnected");
      if (event.code === 1008) {
        emitError({ code: "origin", message: event.reason || "origin" });
      }
      scheduleReconnect();
    });
  }

  emitState("disconnected");
  open();

  return {
    sync(snapshot) {
      const nextValues = { ...snapshot.values };
      for (const [id, value] of Object.entries(nextValues)) {
        if (types.get(id) === "readout" && typeof value === "string") {
          nextValues[id] = truncateReadout(value);
        }
      }
      const nextEnabled = { ...snapshot.enabled };
      if (openedOnce && socket && socket.readyState === 1) {
        if (!snapshotSent) {
          // First sync after hello — full snapshot so the pad does not stay on type defaults
          // (drivers → time, sliders → min) while the HUD already has real values.
          send({ t: "snapshot", values: nextValues, enabled: nextEnabled });
          snapshotSent = true;
        } else {
          for (const [id, value] of Object.entries(nextValues)) {
            if (!sameValue(knownValues[id], value)) {
              send({ t: "value", id, v: value });
            }
          }
          for (const [id, on] of Object.entries(nextEnabled)) {
            if (knownEnabled[id] !== on) {
              send({ t: "enabled", id, on });
            }
          }
        }
      }
      knownValues = nextValues;
      knownEnabled = nextEnabled;
    },
    onValue(fn) {
      onValueFn = fn;
    },
    onPress(fn) {
      onPressFn = fn;
    },
    onState(fn) {
      onStateFn = fn;
    },
    onError(fn) {
      onErrorFn = fn;
    },
    pickFile(accept) {
      return new Promise((resolve, reject) => {
        if (pick) {
          const err = new Error("pick_file already in progress");
          err.code = "pick_file";
          reject(err);
          return;
        }
        pick = { resolve, reject };
        send({ t: "pick_file", accept });
      });
    },
    close() {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = null;
      socket?.close();
      socket = null;
    },
  };
}

function sameValue(a, b) {
  return Object.is(a, b);
}

/** Cut readout text so the UTF-8 result, including `…` when cut, is ≤ 120 bytes. */
export function truncateReadout(text) {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(text);
  if (bytes.length <= READOUT_MAX_BYTES) return text;
  const ellipsis = encoder.encode("…");
  let end = READOUT_MAX_BYTES - ellipsis.length;
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
  const cut = new TextDecoder().decode(bytes.subarray(0, end));
  return cut + "…";
}
