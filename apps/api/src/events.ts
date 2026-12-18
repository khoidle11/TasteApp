import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

const failures = [
  "account.failed",
  "submission.failed",
  "geocoding.failed",
  "http.failed",
  "auth.rejected"
] as const;
type Failure = (typeof failures)[number];
export type EventLogger = { error(event: Failure): void };

const request = new AsyncLocalStorage<{ id: string; started: number }>();

export function withinRequest(handle: () => void): void {
  request.run({ id: randomUUID(), started: performance.now() }, handle);
}

function emit(
  event: Failure | "request.completed" | "server.started",
  level: "info" | "warn" | "error",
  status?: number
): void {
  const context = request.getStore();
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    service: "tasteapp-api",
    level,
    event,
    requestId: context?.id,
    status,
    durationMs:
      context && status !== undefined ? Math.round(performance.now() - context.started) : undefined
  });
  if (level === "error") console.error(line);
  else console.log(line);
}

export const events: EventLogger = {
  error(event) {
    if (failures.includes(event)) emit(event, event === "auth.rejected" ? "warn" : "error");
  }
};

export function serverStarted(): void {
  emit("server.started", "info");
}

export function completed(status: number): string | undefined {
  if (Number.isInteger(status) && status >= 100 && status <= 599) {
    emit("request.completed", status >= 500 ? "error" : status >= 400 ? "warn" : "info", status);
  }
  return request.getStore()?.id;
}
