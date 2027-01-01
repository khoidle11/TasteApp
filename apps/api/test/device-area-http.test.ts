import { expect, it } from "vitest";
import { routeRequest } from "../src/http.js";

it("resolves a guest device point to a ten-mile radius", async () => {
  expect(
    await routeRequest("POST", "/v1/discovery/device-area", {
      body: { status: "granted", point: { latitude: 30, longitude: -97 } }
    })
  ).toEqual({
    statusCode: 200,
    body: {
      status: "resolved",
      area: { kind: "radius", miles: 10, center: { latitude: 30, longitude: -97 } },
      searchLocation: { latitude: 30, longitude: -97 }
    },
    headers: { "cache-control": "no-store" }
  });
});

it("returns fallback for denied and unavailable location without a point", async () => {
  for (const status of ["denied", "unavailable"] as const) {
    expect(await routeRequest("POST", "/v1/discovery/device-area", { body: { status } })).toEqual({
      statusCode: 200,
      body: { status: "fallback", reason: status },
      headers: { "cache-control": "no-store" }
    });
  }
});

it("rejects invalid input and coordinate-bearing query strings without caching", async () => {
  for (const [url, body] of [
    ["/v1/discovery/device-area", { status: "granted", point: { latitude: 91, longitude: 0 } }],
    ["/v1/discovery/device-area", { status: "granted" }],
    ["/v1/discovery/device-area?latitude=30", { status: "denied" }]
  ] as const) {
    expect(await routeRequest("POST", url, { body })).toMatchObject({
      statusCode: 400,
      headers: { "cache-control": "no-store" }
    });
  }
});

it("rejects extra fields on device input rather than accepting unrelated location data", async () => {
  expect(
    await routeRequest("POST", "/v1/discovery/device-area", {
      body: { status: "denied", point: { latitude: 30, longitude: -97 } }
    })
  ).toMatchObject({ statusCode: 400 });
});
