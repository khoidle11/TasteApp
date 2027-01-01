import { it, expect, vi, afterEach } from "vitest";
import { POST } from "../app/dishes/device/route";
import { requestArea } from "../src/request-area";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DeviceSetup } from "../src/device-setup";
afterEach(() => {
  vi.unstubAllGlobals();
});
it("posts the point privately and returns only radius to the view", async () => {
  const point = { latitude: 1, longitude: 2 };
  const send = vi.fn().mockResolvedValue(
    Response.json({
      status: "resolved",
      area: { kind: "radius", miles: 10, center: point },
      searchLocation: point
    })
  );
  vi.stubGlobal("fetch", send);
  expect(await resolveArea({ status: "granted", point })).toEqual({ miles: 10 });
  expect(send).toHaveBeenCalledWith(
    expect.stringMatching(/\/v1\/discovery\/device-area$/),
    expect.objectContaining({
      method: "POST",
      cache: "no-store",
      body: JSON.stringify({ status: "granted", point })
    })
  );
});
it("keeps denial and unavailability local and sends only granted coordinates", async () => {
  const send = vi.fn().mockResolvedValue({ miles: 10 });
  expect(await requestArea(undefined, send)).toBeNull();
  const denied = {
    getCurrentPosition: vi.fn((_success, error: PositionErrorCallback) => {
      error({ code: 1 } as GeolocationPositionError);
    })
  };
  expect(await requestArea(denied, send)).toBeNull();
  expect(send).not.toHaveBeenCalled();
  const allowed = {
    getCurrentPosition: vi.fn((success: PositionCallback) => {
      success({ coords: { latitude: 1, longitude: 2, altitude: 4 } } as GeolocationPosition);
    })
  };
  expect(await requestArea(allowed, send)).toEqual({ miles: 10 });
  expect(send).toHaveBeenCalledWith({ status: "granted", point: { latitude: 1, longitude: 2 } });
});
it("offers location without implying sample rankings change", () => {
  const html = renderToStaticMarkup(createElement(DeviceSetup));
  expect(html).toContain("Use device location");
  expect(html).toContain("Change area");
  expect(html).toContain("Sample rankings stay unchanged");
});
it("discards a position delivered after Change area", async () => {
  const controller = new AbortController();
  const send = vi.fn();
  const delayed = {
    getCurrentPosition: (success: PositionCallback) => {
      controller.abort();
      success({ coords: { latitude: 1, longitude: 2 } } as GeolocationPosition);
    }
  };
  expect(await requestArea(delayed, send, controller.signal)).toBeNull();
  expect(send).not.toHaveBeenCalled();
});
it("does not send device locations in production while rankings are samples", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  try {
    expect(
      await resolveArea({ status: "granted", point: { latitude: 1, longitude: 2 } })
    ).toBeNull();
    expect(send).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});
async function resolveArea(body: unknown) {
  const response = await POST(
    new Request("http://localhost/dishes/device", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    })
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
  return response.json() as Promise<unknown>;
}
it("uses a fixed private browser POST and rejects query-bearing requests", async () => {
  const send = vi.fn().mockResolvedValue(Response.json({ miles: 10 }));
  vi.stubGlobal("fetch", send);
  const client = await import("../src/request-area");
  const input = { status: "granted" as const, point: { latitude: 1, longitude: 2 } };
  await client.resolveArea(input);
  expect(send).toHaveBeenCalledWith(
    "/dishes/device",
    expect.objectContaining({
      body: JSON.stringify(input),
      cache: "no-store",
      method: "POST",
      redirect: "error",
      referrerPolicy: "no-referrer"
    })
  );
  const response = await POST(
    new Request("http://localhost/dishes/device?extra=1", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input)
    })
  );
  expect(response.ok).toBe(false);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(send).toHaveBeenCalledTimes(1);
});
