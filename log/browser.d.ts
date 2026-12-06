import type { Logger } from "./index.js";

/** One deduped error in the ring. Built from an error line's `meta`, so `source` and `message` are untagged. */
export interface BrowserErrorEntry {
  /** Timestamp of the first occurrence. */
  at: string;
  source: string;
  message: string;
  count: number;
  context: Record<string, unknown>;
}

export interface BrowserErrorCaptureOptions {
  /** Default `50`. Throws when not a positive integer. */
  ringSize?: number;
  /** When set, the accessor is also exposed as `window.__<exposeAs>Errors`. Throws when empty. */
  exposeAs?: string;
}

/**
 * Logs window `error` and `unhandledrejection` events through `logger.error`, and keeps a ring of
 * error lines deduped on source + message. The ring is for display only: every repeat is still logged.
 * Returns an accessor that gives copies of the ring entries.
 */
export function installBrowserErrorCapture(
  logger: Logger,
  options?: BrowserErrorCaptureOptions,
): () => BrowserErrorEntry[];
