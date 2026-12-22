import { expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaMenuItemRepository } from "../src/prisma-menu-item-repository.js";
import { routeRequest } from "../src/http.js";
import { InMemoryTasteAppUserRepository } from "../src/identity.js";
import type { MenuItemRepository } from "../src/menu-item.js";
import type { MenuItemDto } from "@tasteapp/contracts";

it("requires sign-in to create a Menu Item", async () => {
  const response = await routeRequest("POST", "/v1/catalog/menu-items", { body: {} });
  expect(response.statusCode).toBe(401);
});

it("requires sign-in to suggest Menu Items or submit Location facts", async () => {
  expect((await routeRequest("GET", "/v1/catalog/menu-items/suggestions?q=ramen")).statusCode).toBe(
    401
  );
  expect(
    (
      await routeRequest(
        "POST",
        "/v1/catalog/menu-items/00000000-0000-4000-8000-000000000001/locations"
      )
    ).statusCode
  ).toBe(401);
});

const path = "/v1/catalog/menu-items";
const restaurantId = "00000000-0000-4000-8000-000000000001";
const canonicalDishId = "00000000-0000-4000-8000-000000000002";
const itemId = "00000000-0000-4000-8000-000000000003";
const locationId = "00000000-0000-4000-8000-000000000004";
const restaurantDishId = "00000000-0000-4000-8000-000000000005";
const body = { restaurantId, canonicalDishId, name: "Spicy Tonkotsu" };
const item: MenuItemDto = {
  ...body,
  id: itemId,
  restaurantDishId,
  verificationState: "unverified",
  locations: []
};
const withLocation: MenuItemDto = {
  ...item,
  locations: [
    {
      locationId,
      active: true,
      priceMinMinor: 1500,
      priceMaxMinor: null,
      currency: "USD",
      lastSeenAt: null,
      verificationState: "unverified"
    }
  ]
};

function context(repository: MenuItemRepository) {
  return {
    accountRepository: new InMemoryTasteAppUserRepository(),
    authContext: {
      provider: "clerk" as const,
      providerSubject: "fixture-menu-item",
      displayName: null,
      email: null
    },
    menuItemRepository: repository,
    rateLimiter: { consume: () => true }
  };
}

const unavailable: MenuItemRepository = {
  findTargets: () => Promise.resolve([]),
  create: () => Promise.resolve(null),
  submitLocation: () => Promise.resolve(null),
  suggest: () => Promise.resolve([])
};

it("returns typed creation, Location update and suggestion responses", async () => {
  const options = context({
    findTargets: () => Promise.resolve([{ id: restaurantId, name: "Ramen shop", locations: [] }]),
    create: () => Promise.resolve(item),
    submitLocation: () => Promise.resolve(withLocation),
    suggest: () => Promise.resolve([withLocation])
  });
  expect(await routeRequest("POST", path, { ...options, body })).toEqual({
    statusCode: 201,
    body: { menuItem: item }
  });
  expect(
    await routeRequest("POST", `${path}/${itemId}/locations`, { ...options, body: { locationId } })
  ).toEqual({ statusCode: 200, body: { menuItem: withLocation } });
  expect(await routeRequest("GET", `${path}/targets?q=ramen`, options)).toEqual({
    statusCode: 200,
    body: { restaurants: [{ id: restaurantId, name: "Ramen shop", locations: [] }] }
  });
  expect(
    await routeRequest("GET", `${path}/suggestions?restaurantId=${restaurantId}&q=spicy`, options)
  ).toEqual({ statusCode: 200, body: { suggestions: [withLocation] } });
});

it("rejects invalid inputs and unavailable related catalog records", async () => {
  const options = context(unavailable);
  expect((await routeRequest("GET", `${path}/targets?q=`, options)).statusCode).toBe(400);
  expect(
    (await routeRequest("POST", path, { ...options, body: { ...body, name: " " } })).statusCode
  ).toBe(400);
  expect((await routeRequest("POST", path, { ...options, body })).statusCode).toBe(404);
  expect(
    (await routeRequest("POST", `${path}/${itemId}/locations`, { ...options, body: {} })).statusCode
  ).toBe(400);
  expect(
    (await routeRequest("POST", `${path}/bad/locations`, { ...options, body: { locationId } }))
      .statusCode
  ).toBe(400);
  expect(
    (
      await routeRequest("POST", `${path}/${itemId}/locations`, {
        ...options,
        body: { locationId }
      })
    ).statusCode
  ).toBe(404);
  expect((await routeRequest("GET", `${path}/suggestions?q=spicy`, options)).statusCode).toBe(400);
});

it("rate limits contributions and keeps persistence errors out of API responses", async () => {
  expect(
    (
      await routeRequest("POST", path, {
        ...context(unavailable),
        body,
        rateLimiter: { consume: () => false }
      })
    ).statusCode
  ).toBe(429);
  const repository = {
    ...unavailable,
    create: () => Promise.reject(new Error("private database detail"))
  };
  expect(await routeRequest("POST", path, { ...context(repository), body })).toEqual({
    statusCode: 500,
    body: { error: "Internal server error" }
  });
});

it("returns a safe failure when the Menu Item catalog database is unavailable", async () => {
  const prisma = new PrismaClient({
    datasourceUrl: "postgresql://test:test@127.0.0.1:1/tasteapp_test?connect_timeout=1"
  });
  try {
    const response = await routeRequest(
      "GET",
      `${path}/suggestions?restaurantId=${restaurantId}&q=spicy+ramen`,
      context(new PrismaMenuItemRepository(prisma))
    );
    expect(response).toEqual({ statusCode: 500, body: { error: "Internal server error" } });
    expect(
      await routeRequest(
        "GET",
        `${path}/targets?q=ramen`,
        context(new PrismaMenuItemRepository(prisma))
      )
    ).toEqual({ statusCode: 500, body: { error: "Internal server error" } });
  } finally {
    await prisma.$disconnect();
  }
});

it("supports specific restaurant context and nearby searches while rejecting invalid coordinates", async () => {
  const options = context({
    ...unavailable,
    findTargets: (_query, _userId, targetOptions) =>
      Promise.resolve([
        { id: restaurantId, name: targetOptions?.handle ?? "Nearby restaurant", locations: [] }
      ])
  });
  expect(
    (await routeRequest("GET", `${path}/targets?handle=ramen-house`, options)).statusCode
  ).toBe(200);
  expect(
    (await routeRequest("GET", `${path}/targets?latitude=47.6&longitude=-122.3`, options))
      .statusCode
  ).toBe(200);
  expect(
    (await routeRequest("GET", `${path}/targets?latitude=91&longitude=0`, options)).statusCode
  ).toBe(400);
  expect(
    (await routeRequest("GET", `${path}/targets?latitude=&longitude=0`, options)).statusCode
  ).toBe(400);
});

it("orders nearby locations by distance, excludes distant and unknown-coordinate locations, and retains them for name search", async () => {
  const remote = {
    id: itemId,
    displayName: "Distant",
    address: null,
    latitude: 47.9,
    longitude: -122.3
  };
  const close = {
    id: locationId,
    displayName: "Downtown",
    address: "100 Main",
    latitude: 47.61,
    longitude: -122.3
  };
  const unknown = {
    id: canonicalDishId,
    displayName: "Unknown distance",
    address: null,
    latitude: null,
    longitude: null
  };
  const database = {
    restaurant: {
      findMany: () =>
        Promise.resolve([
          {
            id: restaurantId,
            displayName: "Noodle house",
            urlHandle: "noodle-house",
            locations: [remote, unknown, close]
          }
        ])
    }
  } as unknown as PrismaClient;
  const repository = new PrismaMenuItemRepository(database);
  const options = context(repository);
  expect(
    (await routeRequest("GET", `${path}/targets?latitude=47.6&longitude=-122.3`, options)).body
  ).toMatchObject({
    restaurants: [
      { name: "Noodle house", locations: [{ id: locationId, distanceMiles: expect.any(Number) }] }
    ]
  });
  expect(
    (await routeRequest("GET", `${path}/targets?q=noodle&latitude=47.6&longitude=-122.3`, options))
      .body
  ).toMatchObject({
    restaurants: [{ locations: [{ id: locationId }, { id: itemId }, { id: canonicalDishId }] }]
  });
  expect(
    (await routeRequest("GET", `${path}/targets?handle=noodle-house`, options)).body
  ).toMatchObject({
    restaurants: [
      {
        urlHandle: "noodle-house",
        locations: [{ id: itemId }, { id: canonicalDishId }, { id: locationId }]
      }
    ]
  });
});
