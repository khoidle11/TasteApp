import { expect, it } from "vitest";
import { routeRequest } from "../src/http.js";
import { MissingPlaceInputSchema } from "../src/missing-place-suggestion.js";

const body = { name: "Test noodles", googleMapsUrl: "https://maps.google.com/?q=test" };

it("validates Google Maps links and optional websites", () => {
  expect(MissingPlaceInputSchema.safeParse(body).success).toBe(true);
  expect(
    MissingPlaceInputSchema.safeParse({
      ...body,
      googleMapsUrl: "https://google.com.evil.example/maps"
    }).success
  ).toBe(false);
  expect(
    MissingPlaceInputSchema.safeParse({ ...body, websiteUrl: "javascript:alert(1)" }).success
  ).toBe(false);
});

it("gates anonymous intake and rate limits before persistence", async () => {
  let stored = 0;
  const options = {
    body,
    clientAddress: "192.0.2.1",
    missingPlaceEnabled: true,
    missingPlaceRepository: {
      create: () => {
        stored++;
        return Promise.resolve();
      }
    },
    rateLimiter: { consume: () => stored < 1 }
  };
  const path = "/v1/missing-place-suggestions";
  expect(
    (await routeRequest("POST", path, { ...options, missingPlaceEnabled: false })).statusCode
  ).toBe(404);
  expect((await routeRequest("POST", path, options)).statusCode).toBe(201);
  expect((await routeRequest("POST", path, options)).statusCode).toBe(429);
  expect(stored).toBe(1);
});

it("rejects invalid and unrelated links without persisting suggestions", async () => {
  for (const googleMapsUrl of [
    "not a link",
    "https://www.google.com/mapsomething",
    "https://user:pass@maps.google.com/?q=test"
  ]) {
    const result = await routeRequest("POST", "/v1/missing-place-suggestions", {
      body: { ...body, googleMapsUrl },
      clientAddress: "192.0.2.10",
      missingPlaceEnabled: true,
      missingPlaceRepository: { create: () => Promise.reject(new Error("unexpected write")) }
    });
    expect(result.statusCode).toBe(400);
  }
});

it("applies the real five-request window separately to each socket peer", async () => {
  const submit = (clientAddress: string) =>
    routeRequest("POST", "/v1/missing-place-suggestions", {
      body,
      clientAddress,
      missingPlaceEnabled: true,
      missingPlaceRepository: { create: () => Promise.resolve() }
    });
  for (let i = 0; i < 5; i++) expect((await submit("192.0.2.2")).statusCode).toBe(201);
  expect((await submit("192.0.2.2")).statusCode).toBe(429);
  expect((await submit("192.0.2.3")).statusCode).toBe(201);
});
