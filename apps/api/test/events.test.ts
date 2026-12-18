import { afterEach, describe, expect, it, vi } from "vitest";
import { completed, events, withinRequest } from "../src/events.js";

afterEach(() => {
  vi.restoreAllMocks();
});
describe("API events", () => {
  it("correlates asynchronous failures with one response without copying arbitrary data", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const info = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const ids = await Promise.all(
      [1, 2].map(
        () =>
          new Promise<string | undefined>((resolve) => {
            withinRequest(() => {
              queueMicrotask(() => {
                events.error("account.failed");
                resolve(completed(200));
              });
            });
          })
      )
    );
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) {
      expect(id).toMatch(/^[a-f0-9-]{36}$/);
      expect(errors).toHaveBeenCalledWith(expect.stringContaining(`"requestId":"${String(id)}"`));
      expect(info).toHaveBeenCalledWith(expect.stringContaining(`"requestId":"${String(id)}"`));
    }
    // @ts-expect-error untyped callers cannot smuggle secrets through an event name
    events.error("Bearer PRIVATE_TOKEN");
    expect(errors).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(errors.mock.calls)).not.toContain("PRIVATE_TOKEN");
    expect(Object.keys(JSON.parse(String(info.mock.calls[0]?.[0])) as object).sort()).toEqual([
      "durationMs",
      "event",
      "level",
      "requestId",
      "service",
      "status",
      "timestamp"
    ]);
  });
});
