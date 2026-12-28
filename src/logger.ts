/**
 * A small logger for the browser's console. A library would add little for one page.
 *
 * Shows everything during development, and only warnings and errors in published builds.
 * Set VITE_LOG_LEVEL to info, warn, error or silent to choose another level.
 */

const LEVELS = ["info", "warn", "error", "silent"] as const;
type Level = (typeof LEVELS)[number];

export function createLogger(level: Level) {
  // bind() keeps the calling line in the console. A wrapper function would hide it.
  const at = (method: "info" | "warn" | "error") =>
    LEVELS.indexOf(method) >= LEVELS.indexOf(level)
      ? console[method].bind(console, "[telemetry]")
      : () => {};
  return { info: at("info"), warn: at("warn"), error: at("error") };
}

const chosen = LEVELS.find((level) => level === import.meta.env.VITE_LOG_LEVEL);

export const logger = createLogger(chosen ?? (import.meta.env.DEV ? "info" : "warn"));
