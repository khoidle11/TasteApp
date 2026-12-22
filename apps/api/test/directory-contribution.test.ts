import { expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { routeRequest } from "../src/http.js";
import { InMemoryTasteAppUserRepository } from "../src/identity.js";
import { InMemoryGeocodingCacheRepository } from "../src/location-discovery.js";
import { PrismaDirectoryProposalRepository } from "../src/prisma-directory-contribution-repository.js";

const proposalPath = "/v1/catalog/directory-proposals";
const addressPath = "/v1/catalog/address-preview";
const id = "00000000-0000-4000-8000-000000000001";
const body = {
  kind: "restaurant-correction",
  restaurantId: id,
  locationId: id,
  restaurantName: "Ramen House",
  address: "100 Main Street"
};
const options = {
  authContext: {
    provider: "clerk" as const,
    providerSubject: "directory-fixture",
    displayName: null,
    email: null
  },
  accountRepository: new InMemoryTasteAppUserRepository(),
  rateLimiter: { consume: () => true }
};
it("accepts independent, unverified correction proposals from signed in diners", async () => {
  expect((await routeRequest("POST", proposalPath, { body })).statusCode).toBe(401);
  const repository = {
    create: () => Promise.resolve({ proposalId: id, verificationState: "unverified" as const })
  };
  expect(
    await routeRequest("POST", proposalPath, {
      ...options,
      body,
      directoryProposalRepository: repository
    })
  ).toEqual({ statusCode: 201, body: { proposalId: id, verificationState: "unverified" } });
  expect(
    (
      await routeRequest("POST", proposalPath, {
        ...options,
        body: {},
        directoryProposalRepository: repository
      })
    ).statusCode
  ).toBe(400);
  expect(
    (
      await routeRequest("POST", proposalPath, {
        ...options,
        body,
        directoryProposalRepository: { create: () => Promise.resolve(null) }
      })
    ).statusCode
  ).toBe(404);
  expect(
    (
      await routeRequest("POST", proposalPath, {
        ...options,
        body,
        rateLimiter: { consume: () => false }
      })
    ).statusCode
  ).toBe(429);
});
it("returns the standardized address and reuses cached geocoding results", async () => {
  let calls = 0;
  const geocodingProvider = {
    id: "fixture",
    geocode: () => {
      calls++;
      return Promise.resolve({
        displayLabel: "100 Main St, Seattle, WA",
        latitude: 47.6,
        longitude: -122.3
      });
    }
  };
  const geocodingCacheRepository = new InMemoryGeocodingCacheRepository();
  const context = { ...options, geocodingProvider, geocodingCacheRepository };
  const expected = {
    statusCode: 200,
    body: { status: "matched", address: "100 Main St, Seattle, WA" }
  };
  expect(
    await routeRequest("POST", addressPath, { ...context, body: { address: "100 Main Street" } })
  ).toEqual(expected);
  expect(
    await routeRequest("POST", addressPath, { ...context, body: { address: "100   MAIN Street" } })
  ).toEqual(expected);
  expect(calls).toBe(1);
  expect(
    (await routeRequest("POST", addressPath, { ...context, body: { address: " " } })).statusCode
  ).toBe(400);
  expect(
    (
      await routeRequest("POST", addressPath, {
        ...context,
        body: { address: "Unknown" },
        geocodingProvider: { id: "fixture", geocode: () => Promise.resolve(null) }
      })
    ).body
  ).toEqual({ status: "not-found" });
  expect(
    (
      await routeRequest("POST", addressPath, {
        ...context,
        body: { address: "Unknown" },
        geocodingProvider: {
          id: "fixture",
          geocode: () => Promise.reject(new Error("unavailable"))
        }
      })
    ).body
  ).toEqual({ status: "unavailable" });
});
it("reports unavailable storage without accepting a directory proposal", async () => {
  const prisma = new PrismaClient({
    datasourceUrl: "postgresql://test:test@127.0.0.1:1/tasteapp_test?connect_timeout=1"
  });
  try {
    expect(
      (
        await routeRequest("POST", proposalPath, {
          ...options,
          body,
          directoryProposalRepository: new PrismaDirectoryProposalRepository(prisma)
        })
      ).statusCode
    ).toBe(500);
  } finally {
    await prisma.$disconnect();
  }
});
