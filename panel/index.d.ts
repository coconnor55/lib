import type { Logger } from "../log/index.js";

/** Default bridge URL from `docs/protocol.md` (Page ↔ bridge). */
export declare const DEFAULT_PANEL_URL: "ws://127.0.0.1:47800";

export type PanelControlType =
  | "button"
  | "toggle"
  | "checkbox"
  | "slider"
  | "stepper"
  | "dropdown"
  | "segmented"
  | "readout";

export interface PanelOption {
  value: string;
  label: string;
}

/** One control in the hello `controls` array. Resolved options only; no shorthand. */
export type PanelControl =
  | { id: string; label: string; type: "button" }
  | { id: string; label: string; type: "toggle" }
  | { id: string; label: string; type: "checkbox" }
  | {
      id: string;
      label: string;
      type: "slider";
      min: number;
      max: number;
      step?: number;
      unit?: string;
      decimals?: number;
      ticks?: number[];
      detents?: number[];
    }
  | {
      id: string;
      label: string;
      type: "stepper";
      min: number;
      max: number;
      step: number;
      unit?: string;
      decimals?: number;
    }
  | {
      id: string;
      label: string;
      type: "dropdown";
      options: PanelOption[];
    }
  | {
      id: string;
      label: string;
      type: "segmented";
      options: PanelOption[];
    }
  | { id: string; label: string; type: "readout" };

/** Wire value for a control (page ↔ bridge). */
export type PanelValue = number | boolean | string;

export interface PanelCredit {
  title: string | null;
  artist: string | null;
  /** May be null; not both `license` and `licenseUrl` are null when `credit` is an object. */
  license: string | null;
  licenseUrl: string | null;
}

export interface PanelFileResult {
  name: string;
  blob: Blob;
  /** As received on the `file` message. `null` when the file has no license tag. */
  credit: PanelCredit | null;
}

/**
 * Bridge panel link, or local `"disconnected"` while the WebSocket is closed
 * (reconnect pending).
 */
export type PanelState = "responding" | "absent" | "taken" | "disconnected";

/** Bridge `error` message fields. */
export interface PanelError {
  code: string;
  message: string;
  ids?: string[];
}

export interface ConnectPanelOptions {
  project: string;
  title: string;
  controls: PanelControl[];
  logger: Logger;
  /** Default `ws://127.0.0.1:47800`. */
  url?: string;
  /** For tests. Default is the global `WebSocket`. */
  WebSocketImpl?: typeof WebSocket;
}

export interface PanelSyncSnapshot {
  values: Record<string, PanelValue>;
  enabled: Record<string, boolean>;
}

export interface PanelHandle {
  /** Sends only differences from the last values/enabled the panel is known to have. */
  sync(snapshot: PanelSyncSnapshot): void;
  onValue(fn: (id: string, v: PanelValue) => void): void;
  onPress(fn: (id: string) => void): void;
  onState(fn: (state: PanelState) => void): void;
  /**
   * Bridge `error` messages (`does_not_fit`, `file_too_large`, …), and a local
   * `{ code: "origin" }` when the socket closes with code 1008. Also logged.
   */
  onError(fn: (error: PanelError) => void): void;
  /**
   * Sends `pick_file`. Resolves with `{ name, blob, credit }` after `file` plus the
   * following binary frame, or `null` on `pick_cancelled`. Rejects when the bridge
   * sends `error` (for example `file_too_large` or `file_read_failed`).
   */
  pickFile(accept: string[]): Promise<PanelFileResult | null>;
  close(): void;
}

/**
 * Opens a WebSocket to the bridge and sends `hello` on open. The first `sync`
 * (or a reconnect when values are already known) sends the full `snapshot`.
 * Later `sync` calls send only changes. Reconnects every 2 s while closed, and
 * never echoes an incoming value back. Readout strings are cut at a UTF-8
 * character boundary so the result, including a trailing `…` when truncated, is
 * 120 bytes or less; shorter text is unchanged. Errors go through `logger` and
 * `onError`.
 */
export function connectPanel(options: ConnectPanelOptions): PanelHandle;
