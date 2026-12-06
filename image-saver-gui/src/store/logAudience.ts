import type { LogApiAudience, LogEvent } from "./types";

/** Infer API audience from a log message (path prefixes after the split). */
export function logApiAudience(event: Pick<LogEvent, "message">): LogApiAudience {
  if (event.message.includes("/client/v1")) return "client";
  if (event.message.includes("/gui/v1")) return "gui";
  return "other";
}
