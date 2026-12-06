import { errorText } from "./index.js";

export function installNodeErrorCapture(logger) {
  // Monitor, not `uncaughtException`: the process must still crash with a non-zero exit.
  process.on("uncaughtExceptionMonitor", (err, origin) => {
    logger.error(origin, errorText(err), {}, err);
  });
}
