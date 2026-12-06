import type { Logger } from "./index.js";

/**
 * Logs uncaught exceptions and unhandled rejections through `logger.error`, with `where` set to the
 * origin (`uncaughtException` or `unhandledRejection`). Node still crashes with a non-zero exit.
 */
export function installNodeErrorCapture(logger: Logger): void;
