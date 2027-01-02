import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { MenuItemSchema, menuItemContributionClient } from "@tasteapp/contracts";
import { afterAll, describe, expect, it } from "vitest";
import { listPublicRestaurantsForDiscovery } from "../src/location-discovery.js";
import { PrismaCatalogSubmissionRepository } from "../src/prisma-catalog-submission-repository.js";
import { routeRequest } from "../src/http.js";
import { PrismaTasteAppUserRepository } from "../src/prisma-tasteapp-user-repository.js";
import { integrationEnabled } from "./integration-database.js";

const enabled = integrationEnabled();
const prisma = enabled ? new PrismaClient() : null;
const restaurants: string[] = [];
const dishes: string[] = [];
const users: string[] = [];
const path = "/v1/catalog/menu-items";

async function fixtures() {
  if (!prisma) throw new Error("Missing test database");
  const accountRepository = new PrismaTasteAppUserRepository(prisma);
  const authContext = {
    provider: "clerk" as const,
    providerSubject: randomUUID(),
    displayName: null,
    email: null
  };
  const user = await accountRepository.findOrCreateByExternalIdentity(authContext);
  users.push(user.id);
  const restaurant = await prisma.restaurant.create({
    data: { displayName: "Noodle house", urlHandle: randomUUID(), verificationState: "verified" }
  });
  restaurants.push(restaurant.id);
  const canonicalDish = await prisma.canonicalDish.create({
    data: { name: "Tonkotsu Ramen", verificationState: "verified" }
  });
  dishes.push(canonicalDish.id);
  return { authContext, accountRepository, restaurant, canonicalDish };
}

describe.skipIf(!enabled)("Menu Item catalog", () => {
  it("creates a named restaurant-level Menu Item linked to one Canonical Dish", async () => {
    const { authContext, accountRepository, restaurant, canonicalDish } = await fixtures();
    const response = await routeRequest("POST", path, {
      authContext,
      accountRepository,
      body: {
        restaurantId: restaurant.id,
        canonicalDishId: canonicalDish.id,
        name: "Spicy Tonkotsu Ramen"
      }
    });
    expect(response.statusCode).toBe(201);
    expect(
      MenuItemSchema.safeParse((response.body as { menuItem: unknown }).menuItem).success
    ).toBe(true);
    expect(response.body).toMatchObject({
      menuItem: {
        name: "Spicy Tonkotsu Ramen",
        restaurantId: restaurant.id,
        canonicalDishId: canonicalDish.id,
        verificationState: "unverified",
        locations: []
      }
    });
  });
  it("creates a Location-specific serving association with independent operational facts", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { authContext, accountRepository, restaurant, canonicalDish } = await fixtures();
    const downtown = await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Downtown",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    const response = await routeRequest("POST", path, {
      authContext,
      accountRepository,
      body: {
        restaurantId: restaurant.id,
        canonicalDishId: canonicalDish.id,
        name: "Classic Tonkotsu",
        location: {
          locationId: downtown.id,
          active: true,
          priceMinMinor: 1500,
          currency: "USD",
          lastSeenAt: "2026-12-18T12:00:00.000Z"
        }
      }
    });
    expect(response.statusCode).toBe(201);
    expect(response.body).toMatchObject({
      menuItem: {
        locations: [
          {
            locationId: downtown.id,
            active: true,
            priceMinMinor: 1500,
            currency: "USD",
            lastSeenAt: "2026-12-18T12:00:00.000Z",
            verificationState: "unverified"
          }
        ]
      }
    });
  });

  it("adds a second serving Location and changes only the first Location's pending facts", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { authContext, accountRepository, restaurant, canonicalDish } = await fixtures();
    const downtown = await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Downtown",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    const airport = await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Airport",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    const created = await routeRequest("POST", path, {
      authContext,
      accountRepository,
      body: {
        restaurantId: restaurant.id,
        canonicalDishId: canonicalDish.id,
        name: "Classic Tonkotsu",
        location: { locationId: downtown.id, priceMinMinor: 1500, currency: "USD" }
      }
    });
    const itemId = (created.body as { menuItem: { id: string } }).menuItem.id;
    const locationPath = `${path}/${itemId}/locations`;
    expect(
      (
        await routeRequest("POST", locationPath, {
          authContext,
          accountRepository,
          body: { locationId: airport.id, priceMinMinor: 1900, currency: "USD" }
        })
      ).statusCode
    ).toBe(200);
    const result = await routeRequest("POST", locationPath, {
      authContext,
      accountRepository,
      body: { locationId: downtown.id, active: false, priceMinMinor: 1500, currency: "USD" }
    });
    expect(result.statusCode).toBe(200);
    const updated = MenuItemSchema.parse((result.body as { menuItem: unknown }).menuItem);
    expect(updated.id).toBe(itemId);
    expect(updated.locations).toHaveLength(2);
    expect(updated.locations.find((location) => location.locationId === downtown.id)).toMatchObject(
      {
        active: false,
        priceMinMinor: 1500,
        currency: "USD",
        priceMaxMinor: null,
        lastSeenAt: null,
        verificationState: "unverified"
      }
    );
    expect(updated.locations.find((location) => location.locationId === airport.id)).toMatchObject({
      active: true,
      priceMinMinor: 1900,
      currency: "USD",
      priceMaxMinor: null,
      lastSeenAt: null,
      verificationState: "unverified"
    });
    const priceCorrection = await routeRequest("POST", locationPath, {
      authContext,
      accountRepository,
      body: { locationId: downtown.id, priceMinMinor: 1600, currency: "USD" }
    });
    expect(priceCorrection.statusCode).toBe(200);
    const corrected = MenuItemSchema.parse(
      (priceCorrection.body as { menuItem: unknown }).menuItem
    );
    expect(
      corrected.locations.find((location) => location.locationId === downtown.id)
    ).toMatchObject({ active: false, priceMinMinor: 1600 });
  });

  it("suggests existing Menu Items without revealing another user's pending submission", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { authContext, accountRepository, restaurant, canonicalDish } = await fixtures();
    const otherAuth = { ...authContext, providerSubject: randomUUID() };
    users.push((await accountRepository.findOrCreateByExternalIdentity(otherAuth)).id);
    const create = async (name: string, context = authContext) => {
      const result = await routeRequest("POST", path, {
        authContext: context,
        accountRepository,
        body: { restaurantId: restaurant.id, canonicalDishId: canonicalDish.id, name }
      });
      expect(result.statusCode).toBe(201);
      return (result.body as { menuItem: { id: string } }).menuItem.id;
    };
    const verified = await create("Spicy Tonkotsu Ramen");
    const own = await create("Classic Tonkotsu Ramen");
    await create("Secret Tonkotsu Ramen", otherAuth);
    await prisma.menuItem.update({
      where: { id: verified },
      data: { verificationState: "verified" }
    });
    const result = await routeRequest(
      "GET",
      `${path}/suggestions?restaurantId=${restaurant.id}&q=tonkotsu`,
      { authContext, accountRepository }
    );
    expect(result.statusCode).toBe(200);
    expect(
      (result.body as { suggestions: { id: string }[] }).suggestions.map((item) => item.id).sort()
    ).toEqual([verified, own].sort());
  });

  it("rejects cross-Restaurant Locations, inaccessible parents, invalid prices and preserves verified facts", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { authContext, accountRepository, restaurant, canonicalDish } = await fixtures();
    const otherRestaurant = await prisma.restaurant.create({
      data: {
        displayName: "Other restaurant",
        urlHandle: randomUUID(),
        verificationState: "verified"
      }
    });
    restaurants.push(otherRestaurant.id);
    const otherLocation = await prisma.location.create({
      data: {
        restaurantId: otherRestaurant.id,
        displayName: "Other",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    const ownLocation = await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Own",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    const base = {
      restaurantId: restaurant.id,
      canonicalDishId: canonicalDish.id,
      name: "Classic Tonkotsu"
    };
    const submit = (body: unknown) =>
      routeRequest("POST", path, { authContext, accountRepository, body });
    expect((await submit({ ...base, location: { locationId: otherLocation.id } })).statusCode).toBe(
      404
    );
    expect(
      (
        await submit({
          ...base,
          location: {
            locationId: ownLocation.id,
            priceMinMinor: 1500,
            priceMaxMinor: 1000,
            currency: "USD"
          }
        })
      ).statusCode
    ).toBe(400);
    const otherAuth = { ...authContext, providerSubject: randomUUID() };
    const otherUser = await accountRepository.findOrCreateByExternalIdentity(otherAuth);
    users.push(otherUser.id);
    const hiddenDish = await prisma.canonicalDish.create({
      data: { name: "Pending dish", submittedByTasteAppUserId: otherUser.id }
    });
    dishes.push(hiddenDish.id);
    expect((await submit({ ...base, canonicalDishId: hiddenDish.id })).statusCode).toBe(404);
    const created = await submit({
      ...base,
      location: { locationId: ownLocation.id, priceMinMinor: 1500, currency: "USD" }
    });
    expect(created.statusCode).toBe(201);
    const item = (created.body as { menuItem: { id: string; restaurantDishId: string } }).menuItem;
    const updatePath = `${path}/${item.id}/locations`;
    expect(
      (
        await routeRequest("POST", updatePath, {
          authContext: otherAuth,
          accountRepository,
          body: { locationId: ownLocation.id, active: false }
        })
      ).statusCode
    ).toBe(404);
    await prisma.restaurantDishLocation.update({
      where: {
        restaurantDishId_locationId: {
          restaurantDishId: item.restaurantDishId,
          locationId: ownLocation.id
        }
      },
      data: { verificationState: "verified", active: true, priceMinMinor: 1500, currency: "USD" }
    });
    expect(
      (
        await routeRequest("POST", updatePath, {
          authContext,
          accountRepository,
          body: { locationId: ownLocation.id, active: false }
        })
      ).statusCode
    ).toBe(200);
    const result = await routeRequest(
      "GET",
      `${path}/suggestions?restaurantId=${restaurant.id}&q=classic`,
      { authContext, accountRepository }
    );
    expect(result.body).toMatchObject({
      suggestions: [
        {
          id: item.id,
          locations: [{ locationId: ownLocation.id, active: true, priceMinMinor: 1500 }]
        }
      ]
    });
  });
  it("accepts independent concurrent proposals for the same verified Menu Item and protects published facts", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { authContext, accountRepository, restaurant, canonicalDish } = await fixtures();
    const otherAuth = { ...authContext, providerSubject: randomUUID() };
    users.push((await accountRepository.findOrCreateByExternalIdentity(otherAuth)).id);
    const location = await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Downtown",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    const created = await routeRequest("POST", path, {
      authContext,
      accountRepository,
      body: {
        restaurantId: restaurant.id,
        canonicalDishId: canonicalDish.id,
        name: "Spicy Tonkotsu"
      }
    });
    const item = MenuItemSchema.parse((created.body as { menuItem: unknown }).menuItem);
    await prisma.menuItem.update({
      where: { id: item.id },
      data: { verificationState: "verified" }
    });
    const submit = (context: typeof authContext, active: boolean, priceMinMinor: number) =>
      routeRequest("POST", `${path}/${item.id}/locations`, {
        authContext: context,
        accountRepository,
        body: { locationId: location.id, active, priceMinMinor, currency: "USD" }
      });
    const [first, second] = await Promise.all([
      submit(authContext, false, 1500),
      submit(otherAuth, true, 1900)
    ]);
    expect([first.statusCode, second.statusCode]).toEqual([200, 200]);
    expect(first.body).toMatchObject({
      menuItem: {
        locations: [{ active: false, priceMinMinor: 1500, verificationState: "unverified" }]
      }
    });
    expect(second.body).toMatchObject({
      menuItem: {
        locations: [{ active: true, priceMinMinor: 1900, verificationState: "unverified" }]
      }
    });
    await prisma.restaurantDishLocation.update({
      where: {
        restaurantDishId_locationId: {
          restaurantDishId: item.restaurantDishId,
          locationId: location.id
        }
      },
      data: { verificationState: "verified", active: true, priceMinMinor: 1700, currency: "USD" }
    });
    const correction = await submit(authContext, false, 1400);
    expect(correction.statusCode).toBe(200);
    expect(correction.body).toMatchObject({
      menuItem: {
        locations: [
          {
            active: true,
            priceMinMinor: 1700,
            verificationState: "verified",
            pendingProposal: { active: false, priceMinMinor: 1400 }
          }
        ]
      }
    });
  });

  it("provides real Restaurant and Location choices without exposing other contributors' pending Locations", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { authContext, accountRepository, restaurant } = await fixtures();
    const other = await accountRepository.findOrCreateByExternalIdentity({
      ...authContext,
      providerSubject: randomUUID()
    });
    users.push(other.id);
    const visible = await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Downtown",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Hidden",
        kind: "STANDALONE",
        submittedByTasteAppUserId: other.id
      }
    });
    const result = await routeRequest("GET", `${path}/targets?q=Noodle`, {
      authContext,
      accountRepository
    });
    expect(result.statusCode).toBe(200);
    const targets = (result.body as { restaurants: { id: string; locations: { id: string }[] }[] })
      .restaurants;
    expect(
      targets
        .find((target) => target.id === restaurant.id)
        ?.locations.map((location) => location.id)
    ).toEqual([visible.id]);
  });

  it("connects shared web and mobile contribution requests through the real catalog API", async () => {
    const { authContext, accountRepository, restaurant, canonicalDish } = await fixtures();
    const client = menuItemContributionClient(async (url, body) => {
      const response = await routeRequest(body === undefined ? "GET" : "POST", url, {
        authContext,
        accountRepository,
        body
      });
      expect(response.statusCode).toBe(body === undefined ? 200 : 201);
      return response.body;
    });
    const matchingRestaurant = (await client.restaurants("Noodle")).find(
      (item) => item.id === restaurant.id
    );
    const matchingDish = (await client.canonicalDishes("Tonkotsu")).find(
      (item) => item.id === canonicalDish.id
    );
    expect(matchingRestaurant?.id).toBe(restaurant.id);
    expect(matchingDish?.id).toBe(canonicalDish.id);
    expect(await client.suggestions(restaurant.id, "Distinct Bowl")).toEqual([]);
    const created = await client.create({
      restaurantId: restaurant.id,
      canonicalDishId: canonicalDish.id,
      name: "Distinct Bowl"
    });
    expect(
      (await client.suggestions(restaurant.id, "Distinct Bowl")).map((item) => item.id)
    ).toEqual([created.id]);
  });
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.restaurant.deleteMany({ where: { id: { in: restaurants } } });
  await prisma.canonicalDish.deleteMany({ where: { id: { in: dishes } } });
  await prisma.tasteAppUser.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

it.skipIf(!enabled)("shows one Chain Candidate nearest first only after verification", async () => {
  if (!prisma) throw new Error("Missing test database");
  const { authContext, accountRepository, restaurant } = await fixtures();
  const data = {
    restaurantId: restaurant.id,
    kind: "STANDALONE" as const,
    latitude: 40,
    longitude: -75
  };
  await prisma.location.create({
    data: { ...data, displayName: "Zoo", verificationState: "verified" }
  });
  const second = await prisma.location.create({
    data: { ...data, latitude: 40.00001, displayName: "Airport" }
  });
  const lookup = () =>
    routeRequest(
      "GET",
      path + "/targets?latitude=40&longitude=-75&handle=" + restaurant.urlHandle,
      { authContext, accountRepository }
    );
  expect((await lookup()).body).toMatchObject({
    restaurants: [{ chainCandidate: false, locations: [{ name: "Zoo" }] }]
  });
  await prisma.location.update({
    where: { id: second.id },
    data: { verificationState: "verified" }
  });
  expect((await lookup()).body).toMatchObject({
    restaurants: [{ chainCandidate: true, locations: [{ name: "Zoo" }, { name: "Airport" }] }]
  });
  const catalog = await listPublicRestaurantsForDiscovery({
    repository: new PrismaCatalogSubmissionRepository(prisma),
    searchLocationInput: { source: "device", latitude: 40.00001, longitude: -75 }
  });
  expect(catalog.filter((item) => item.id === restaurant.id)).toMatchObject([
    { chainCandidate: true, location: { name: "Airport" } }
  ]);
});
