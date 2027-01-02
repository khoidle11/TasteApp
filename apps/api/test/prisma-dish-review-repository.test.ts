import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it, vi } from "vitest";
import { routeRequest } from "../src/http.js";
import { PrismaTasteAppUserRepository } from "../src/prisma-tasteapp-user-repository.js";
import { listContributingDishReviews } from "../src/dish-review.js";
import { PrismaDishReviewRepository } from "../src/prisma-dish-review-repository.js";
import { integrationEnabled } from "./integration-database.js";

const enabled = integrationEnabled();
const prisma = enabled ? new PrismaClient() : null;
const restaurants: string[] = [];
const dishes: string[] = [];
const users: string[] = [];
const orphanedContributors: string[] = [];
const path = "/v1/dish-reviews";

async function fixture() {
  if (!prisma) throw new Error("Missing test database");
  const accountRepository = new PrismaTasteAppUserRepository(prisma);
  const authContext = {
    provider: "clerk" as const,
    providerSubject: randomUUID(),
    displayName: "Diner",
    email: null
  };
  const user = await accountRepository.findOrCreateByExternalIdentity(authContext);
  users.push(user.id);
  const restaurant = await prisma.restaurant.create({
    data: { displayName: "Ramen House", urlHandle: randomUUID(), verificationState: "verified" }
  });
  restaurants.push(restaurant.id);
  const canonical = await prisma.canonicalDish.create({
    data: { name: "Tonkotsu Ramen", verificationState: "verified" }
  });
  dishes.push(canonical.id);
  const location = await prisma.location.create({
    data: {
      restaurantId: restaurant.id,
      displayName: "Downtown",
      kind: "STANDALONE",
      verificationState: "verified"
    }
  });
  const item = await prisma.menuItem.create({
    data: {
      restaurantId: restaurant.id,
      name: "Classic Tonkotsu",
      verificationState: "verified",
      restaurantDish: {
        create: {
          canonicalDishId: canonical.id,
          locations: { create: { locationId: location.id, verificationState: "verified" } }
        }
      }
    },
    include: { restaurantDish: true }
  });
  if (!item.restaurantDish) throw new Error("Missing RestaurantDish");
  return {
    accountRepository,
    authContext,
    user,
    restaurant,
    location,
    canonicalDishId: canonical.id,
    restaurantDishId: item.restaurantDish.id
  };
}

function reviewBody(restaurantDishId: string, locationId: string) {
  return {
    restaurantDishId,
    locationId,
    submissionId: randomUUID(),
    taste: 5,
    value: 4,
    portion: 4,
    temperature: 5,
    ingredientQuality: 5,
    note: "Rich broth."
  };
}

describe.skipIf(!enabled)("Structured Dish Reviews", () => {
  it("graduates concurrent contributors at seven days and notices a reset between reads", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { restaurantDishId, canonicalDishId, location, user } = await fixture();
    const point = { latitude: 40, longitude: -75 };
    await prisma.location.update({ where: { id: location.id }, data: point });
    const repository = new PrismaDishReviewRepository(prisma);
    const contributors = [user.id];
    for (let i = 0; i < 2; i++) {
      const contributor = await prisma.tasteAppUser.create({ data: {} });
      users.push(contributor.id);
      contributors.push(contributor.id);
    }
    const add = (owner: string) =>
      repository.create(reviewBody(restaurantDishId, location.id), owner);
    const rank = async () =>
      (
        await routeRequest("POST", "/v1/discovery/rankings", {
          body: { canonicalDishId, area: { point } }
        })
      ).body;
    const submitted = await Promise.all(contributors.map(add));
    expect(await rank()).toMatchObject({ ranked: [{ count: 3, emerging: true }] });
    const today = Date.now();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(today + 8 * 86400000);
      expect(await rank()).toMatchObject({ ranked: [{ count: 3, emerging: false }] });
      const remove = async (index: number) => {
        const review = submitted[index],
          owner = contributors[index];
        if (!review || !owner) throw new Error("Missing review");
        expect(await repository.delete(review.id, owner)).toBe(true);
      };
      await remove(0);
      expect(await rank()).toMatchObject({ ranked: [{ count: 2, emerging: false }] });
      await Promise.all([remove(1), remove(2)]);
      vi.setSystemTime(today + 20 * 86400000);
      await Promise.all(contributors.map(add));
      expect(await rank()).toMatchObject({ ranked: [{ count: 3, emerging: true }] });
      vi.setSystemTime(today + 28 * 86400000);
      expect(await rank()).toMatchObject({ ranked: [{ count: 3, emerging: false }] });
    } finally {
      vi.useRealTimers();
    }
  });
  it("settles the global age gate before a distant deletion lowers the threshold", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { restaurantDishId, canonicalDishId, location, restaurant } = await fixture();
    const point = { latitude: 40, longitude: -75 };
    const distant = { latitude: 42, longitude: -75 };
    await prisma.location.update({ where: { id: location.id }, data: point });
    const other = await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Airport",
        kind: "STANDALONE",
        verificationState: "verified",
        ...distant
      }
    });
    await prisma.restaurantDishLocation.create({
      data: { restaurantDishId, locationId: other.id, verificationState: "verified" }
    });
    // Roll out to an existing catalog with 3 and 10 contributors. Both entries
    // share a threshold of 4 even when the search contains only one of them.
    const rows = [];
    for (let i = 0; i < 10; i++) {
      const author = await prisma.tasteAppUser.create({ data: {} });
      users.push(author.id);
      const contributor = await prisma.reviewContributor.create({
        data: { tasteAppUserId: author.id }
      });
      const review = await prisma.dishReview.create({
        data: { ...reviewBody(restaurantDishId, other.id), contributorId: contributor.id }
      });
      if (i < 3)
        await prisma.dishReview.create({
          data: { ...reviewBody(restaurantDishId, location.id), contributorId: contributor.id }
        });
      rows.push({ owner: author.id, id: review.id });
    }
    const first = rows[0],
      last = rows.at(-1);
    if (!first || !last) throw new Error("Missing owner");
    const repository = new PrismaDishReviewRepository(prisma);
    const rank = async (center: typeof point) =>
      (
        await routeRequest("POST", "/v1/discovery/rankings", {
          body: { canonicalDishId, area: { point: center } }
        })
      ).body;
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(Date.now() + 8 * 86400000);
      expect(await repository.delete(last.id, last.owner)).toBe(true);
      expect(await rank(distant)).toMatchObject({ ranked: [{ count: 9, emerging: false }] });
      expect(await rank(point)).toMatchObject({ ranked: [{ count: 3, emerging: true }] });
      await repository.create(reviewBody(restaurantDishId, location.id), first.owner);
      expect(await rank(point)).toMatchObject({ ranked: [{ count: 3, emerging: true }] });
      await repository.create(reviewBody(restaurantDishId, location.id), last.owner);
      expect(await rank(point)).toMatchObject({ ranked: [{ count: 4, emerging: false }] });
    } finally {
      vi.useRealTimers();
    }
  });
  it("lets a signed-in diner create a structured review and retrieve it at the serving Location", async () => {
    const { accountRepository, authContext, restaurantDishId, location } = await fixture();
    const body = reviewBody(restaurantDishId, location.id);
    expect(
      await routeRequest(
        "GET",
        `${path}/target?restaurantDishId=${restaurantDishId}&locationId=${location.id}`,
        { authContext, accountRepository }
      )
    ).toEqual({
      statusCode: 200,
      body: {
        target: {
          restaurantDishId,
          locationId: location.id,
          name: "Classic Tonkotsu",
          restaurant: "Ramen House",
          location: "Downtown",
          locations: [{ id: location.id, name: "Downtown" }]
        }
      }
    });
    expect((await routeRequest("POST", path, { body })).statusCode).toBe(401);
    const created = await routeRequest("POST", path, { authContext, accountRepository, body });
    expect(created.statusCode).toBe(201);
    const result = await routeRequest(
      "GET",
      `${path}?restaurantDishId=${restaurantDishId}&locationId=${location.id}`
    );
    expect(result.statusCode).toBe(200);
    expect(result.body).toMatchObject({
      reviews: [
        {
          restaurantDishId,
          locationId: location.id,
          taste: 5,
          value: 4,
          portion: 4,
          temperature: 5,
          ingredientQuality: 5,
          note: "Rich broth."
        }
      ]
    });
  });
  it("allows only the author to edit, correct the serving Location and delete a review", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { accountRepository, authContext, restaurant, restaurantDishId, location } =
      await fixture();
    const airport = await prisma.location.create({
      data: {
        restaurantId: restaurant.id,
        displayName: "Airport",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    await prisma.restaurantDishLocation.create({
      data: { restaurantDishId, locationId: airport.id, verificationState: "verified" }
    });
    const created = await routeRequest("POST", path, {
      authContext,
      accountRepository,
      body: reviewBody(restaurantDishId, location.id)
    });
    const review = (created.body as { review: { id: string; createdAt: string } }).review;
    const reviewPath = `${path}/${review.id}`;
    const otherAuth = { ...authContext, providerSubject: randomUUID() };
    users.push((await accountRepository.findOrCreateByExternalIdentity(otherAuth)).id);
    expect(
      (
        await routeRequest("PATCH", reviewPath, {
          authContext: otherAuth,
          accountRepository,
          body: { taste: 1 }
        })
      ).statusCode
    ).toBe(404);
    expect(
      (await routeRequest("DELETE", reviewPath, { authContext: otherAuth, accountRepository }))
        .statusCode
    ).toBe(404);
    const updated = await routeRequest("PATCH", reviewPath, {
      authContext,
      accountRepository,
      body: { taste: 3, locationId: airport.id, note: null }
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.body).toMatchObject({
      review: {
        id: review.id,
        createdAt: review.createdAt,
        locationId: airport.id,
        taste: 3,
        note: null
      }
    });
    const prior = await routeRequest(
      "GET",
      `${path}?restaurantDishId=${restaurantDishId}&locationId=${location.id}`
    );
    expect(prior.body).toEqual({ reviews: [] });
    const current = await routeRequest(
      "GET",
      `${path}?restaurantDishId=${restaurantDishId}&locationId=${airport.id}`
    );
    expect(current.body).toMatchObject({ reviews: [{ id: review.id, taste: 3 }] });
    expect(
      (await routeRequest("DELETE", reviewPath, { authContext, accountRepository })).statusCode
    ).toBe(200);
    expect(
      (
        await routeRequest(
          "GET",
          `${path}?restaurantDishId=${restaurantDishId}&locationId=${airport.id}`
        )
      ).body
    ).toEqual({ reviews: [] });
  });

  it("deduplicates retries and selects the newest eligible review from each distinct contributor", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { accountRepository, authContext, restaurantDishId, location } = await fixture();
    const target = { restaurantDishId, locationId: location.id };
    const submit = (body: unknown) =>
      routeRequest("POST", path, {
        authContext,
        accountRepository,
        body,
        rateLimiter: { consume: () => true }
      });
    const firstBody = { ...reviewBody(restaurantDishId, location.id), taste: 3 };
    const [first, retry] = await Promise.all([submit(firstBody), submit(firstBody)]);
    expect([first.statusCode, retry.statusCode]).toEqual([201, 201]);
    expect(first.body).toEqual(retry.body);
    const firstId = (first.body as { review: { id: string } }).review.id;
    const airport = await prisma.location.create({
      data: {
        restaurantId: location.restaurantId,
        displayName: "Airport",
        kind: "STANDALONE",
        verificationState: "verified"
      }
    });
    await prisma.restaurantDishLocation.create({
      data: { restaurantDishId, locationId: airport.id, verificationState: "verified" }
    });
    for (const change of [
      { taste: 5 },
      { value: 1 },
      { portion: 1 },
      { temperature: 1 },
      { ingredientQuality: 1 },
      { note: "Different note" },
      { locationId: airport.id }
    ]) {
      expect((await submit({ ...firstBody, ...change })).statusCode).toBe(409);
    }
    expect((await submit({ ...firstBody, note: "  Rich broth.  " })).body).toEqual(first.body);
    expect(
      (await routeRequest("GET", `${path}/mine`, { authContext, accountRepository })).body
    ).toEqual({ reviews: [(first.body as { review: unknown }).review] });
    const second = await submit(reviewBody(restaurantDishId, location.id));
    const secondId = (second.body as { review: { id: string } }).review.id;
    expect(secondId).not.toBe(firstId);
    await prisma.dishReview.update({
      where: { id: firstId },
      data: { createdAt: new Date("2026-12-01T12:00:00Z") }
    });
    await prisma.dishReview.update({
      where: { id: secondId },
      data: { createdAt: new Date("2026-12-02T12:00:00Z") }
    });
    const repository = new PrismaDishReviewRepository(prisma);
    const evidence = () => listContributingDishReviews(target, repository);
    expect((await evidence()).map((review) => review.id)).toEqual([secondId]);
    expect(
      (
        await routeRequest("PATCH", `${path}/${firstId}`, {
          authContext,
          accountRepository,
          body: { note: "Corrected older note" }
        })
      ).statusCode
    ).toBe(200);
    expect((await evidence()).map((review) => review.id)).toEqual([secondId]);
    // A delayed retry must not undo a correction or redefine the original request.
    expect((await submit(firstBody)).body).toMatchObject({
      review: { id: firstId, note: "Corrected older note" }
    });
    expect((await submit({ ...firstBody, note: "Corrected older note" })).statusCode).toBe(409);
    await prisma.dishReview.update({ where: { id: secondId }, data: { rankingEligible: false } });
    expect((await evidence()).map((review) => review.id)).toEqual([firstId]);
    await prisma.dishReview.update({ where: { id: secondId }, data: { rankingEligible: true } });
    expect(
      (await routeRequest("DELETE", `${path}/${secondId}`, { authContext, accountRepository }))
        .statusCode
    ).toBe(200);
    expect((await evidence()).map((review) => review.id)).toEqual([firstId]);
  });

  it("saves reviews of the author's pending catalog entry and publishes evidence only after catalog verification", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { accountRepository, authContext, restaurant, canonicalDishId, location } =
      await fixture();
    const createdItem = await routeRequest("POST", "/v1/catalog/menu-items", {
      authContext,
      accountRepository,
      body: {
        restaurantId: restaurant.id,
        canonicalDishId,
        name: "Pending ramen",
        location: { locationId: location.id }
      }
    });
    const item = (createdItem.body as { menuItem: { id: string; restaurantDishId: string } })
      .menuItem;
    const target = { restaurantDishId: item.restaurantDishId, locationId: location.id };
    const input = reviewBody(target.restaurantDishId, target.locationId);
    const otherAuth = { ...authContext, providerSubject: randomUUID() };
    users.push((await accountRepository.findOrCreateByExternalIdentity(otherAuth)).id);
    expect(
      (await routeRequest("POST", path, { authContext: otherAuth, accountRepository, body: input }))
        .statusCode
    ).toBe(404);
    const created = await routeRequest("POST", path, {
      authContext,
      accountRepository,
      body: input
    });
    expect(created.statusCode).toBe(201);
    const reviewId = (created.body as { review: { id: string } }).review.id;
    expect(
      (await routeRequest("GET", `${path}/mine`, { authContext, accountRepository })).body
    ).toMatchObject({ reviews: [{ id: reviewId }] });
    const repository = new PrismaDishReviewRepository(prisma);
    expect(await listContributingDishReviews(target, repository)).toEqual([]);
    expect(
      (
        await routeRequest(
          "GET",
          `${path}?restaurantDishId=${target.restaurantDishId}&locationId=${target.locationId}`
        )
      ).body
    ).toEqual({ reviews: [] });
    await prisma.menuItem.update({
      where: { id: item.id },
      data: { verificationState: "verified" }
    });
    await prisma.restaurantDishLocation.update({
      where: { restaurantDishId_locationId: target },
      data: { verificationState: "verified" }
    });
    expect(
      (await listContributingDishReviews(target, repository)).map((review) => review.id)
    ).toEqual([reviewId]);
  });

  it("preserves anonymous review history and one contributor after account deletion", async () => {
    if (!prisma) throw new Error("Missing test database");
    const { accountRepository, authContext, user, restaurantDishId, location } = await fixture();
    const target = { restaurantDishId, locationId: location.id };
    const first = await routeRequest("POST", path, {
      authContext,
      accountRepository,
      body: reviewBody(restaurantDishId, location.id)
    });
    const second = await routeRequest("POST", path, {
      authContext,
      accountRepository,
      body: reviewBody(restaurantDishId, location.id)
    });
    expect([first.statusCode, second.statusCode]).toEqual([201, 201]);
    const contributor = await prisma.reviewContributor.findUniqueOrThrow({
      where: { tasteAppUserId: user.id }
    });
    orphanedContributors.push(contributor.id);
    await prisma.tasteAppUser.delete({ where: { id: user.id } });
    const repository = new PrismaDishReviewRepository(prisma);
    const evidence = await listContributingDishReviews(target, repository);
    expect(evidence).toHaveLength(1);
    expect(evidence[0]?.authorName).toBeNull();
    const history = await repository.listPublic(target);
    expect(history.map((review) => review.authorName)).toEqual([null, null]);
    expect(Object.keys(history[0] ?? {})).not.toContain("contributorId");
  });

  it("rejects missing signals, invalid scores, unknown serving associations, and malformed corrections", async () => {
    const { accountRepository, authContext, restaurantDishId, location } = await fixture();
    const body = reviewBody(restaurantDishId, location.id);
    for (const field of [
      "taste",
      "value",
      "portion",
      "temperature",
      "ingredientQuality"
    ] as const) {
      const required = { ...body };
      Reflect.deleteProperty(required, field);
      expect(
        (await routeRequest("POST", path, { authContext, accountRepository, body: required }))
          .statusCode
      ).toBe(400);
    }
    for (const taste of [0, 6, 2.5]) {
      expect(
        (
          await routeRequest("POST", path, {
            authContext,
            accountRepository,
            body: { ...body, taste }
          })
        ).statusCode
      ).toBe(400);
    }
    expect(
      (
        await routeRequest("POST", path, {
          authContext,
          accountRepository,
          body: { ...body, locationId: randomUUID() }
        })
      ).statusCode
    ).toBe(404);
    expect(
      (
        await routeRequest("PATCH", `${path}/${randomUUID()}`, {
          authContext,
          accountRepository,
          body: { taste: 7 }
        })
      ).statusCode
    ).toBe(400);
  });
});

afterAll(async () => {
  if (!prisma) return;
  await prisma.dishReview.deleteMany({
    where: { association: { restaurantDish: { menuItem: { restaurantId: { in: restaurants } } } } }
  });
  await prisma.reviewContributor.deleteMany({
    where: { OR: [{ tasteAppUserId: { in: users } }, { id: { in: orphanedContributors } }] }
  });
  await prisma.restaurant.deleteMany({ where: { id: { in: restaurants } } });
  await prisma.canonicalDish.deleteMany({ where: { id: { in: dishes } } });
  await prisma.tasteAppUser.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});
