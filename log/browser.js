import { errorText } from "./index.js";

export function installBrowserErrorCapture(logger, { ringSize = 50, exposeAs } = {}) {
  if (!Number.isInteger(ringSize) || ringSize < 1) {
    throw new Error("lib/log installBrowserErrorCapture: ringSize must be a positive integer");
  }
  if (exposeAs !== undefined && (typeof exposeAs !== "string" || exposeAs.length === 0)) {
    throw new Error("lib/log installBrowserErrorCapture: exposeAs must be a non-empty string");
  }

  const entries = [];
  logger.onLine((line, meta) => {
    if (meta === null) {
      return;
    }
    const existing = entries.find((e) => e.source === meta.where && e.message === meta.text);
    if (existing) {
      existing.count += 1;
      return;
    }
    entries.push({ at: line.timestamp, source: meta.where, message: meta.text, count: 1, context: line.context });
    if (entries.length > ringSize) {
      entries.shift();
    }
  });

  window.addEventListener("error", (ev) => {
    logger.error("window", errorText(ev.error ?? ev.message), { file: ev.filename, line: ev.lineno }, ev.error);
  });
  window.addEventListener("unhandledrejection", (ev) => {
    logger.error("promise", errorText(ev.reason), {}, ev.reason);
  });

  const accessor = () => entries.map((e) => ({ ...e }));
  if (exposeAs !== undefined) {
    window[`__${exposeAs}Errors`] = accessor;
  }
  return accessor;
}
