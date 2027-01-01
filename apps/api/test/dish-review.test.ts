import { expect, it } from "vitest";
import { evaluateFoodQuality } from "../src/food-quality-evaluation.js";
import { PrismaClient } from "@prisma/client";
import type { DishReviewDto } from "@tasteapp/contracts";
import { InMemoryTasteAppUserRepository } from "../src/identity.js";
import { routeRequest } from "../src/http.js";
import { listContributingDishReviews, type DishReviewRepository } from "../src/dish-review.js";
import {
  PrismaDishReviewRepository,
  toDishReviewDto
} from "../src/prisma-dish-review-repository.js";

const path = "/v1/dish-reviews";
const id = "00000000-0000-4000-8000-000000000001";
const target = { restaurantDishId: id, locationId: id };
const publicPath = `${path}?restaurantDishId=${id}&locationId=${id}`;
const input = {
  ...target,
  submissionId: id,
  taste: 5,
  value: 4,
  portion: 3,
  temperature: 2,
  ingredientQuality: 1
};
const review: DishReviewDto = {
  ...target,
  id,
  taste: 5,
  value: 4,
  portion: 3,
  temperature: 2,
  ingredientQuality: 1,
  note: null,
  authorName: "Diner",
  createdAt: "2026-12-01T12:00:00.000Z",
  updatedAt: "2026-12-01T12:00:00.000Z"
};
const unavailable: DishReviewRepository = {
  getTarget: () => Promise.resolve(null),
  create: () => Promise.resolve(null),
  update: () => Promise.resolve(null),
  delete: () => Promise.resolve(false),
  listOwn: () => Promise.resolve([]),
  listPublic: () => Promise.resolve([]),
  listEligibleEvidence: () => Promise.resolve([])
};
function context(repository: DishReviewRepository) {
  return {
    authContext: {
      provider: "clerk" as const,
      providerSubject: "review-fixture",
      displayName: null,
      email: null
    },
    accountRepository: new InMemoryTasteAppUserRepository(),
    dishReviewRepository: repository,
    rateLimiter: { consume: () => true }
  };
}

it("keeps public reviews open while requiring authentication for review mutation and private history", async () => {
  expect((await routeRequest("POST", path)).statusCode).toBe(401);
  expect((await routeRequest("PATCH", `${path}/${id}`)).statusCode).toBe(401);
  expect((await routeRequest("DELETE", `${path}/${id}`)).statusCode).toBe(401);
  expect((await routeRequest("GET", `${path}/mine`)).statusCode).toBe(401);
  expect(await routeRequest("GET", publicPath, { dishReviewRepository: unavailable })).toEqual({
    statusCode: 200,
    body: { reviews: [] }
  });
});

it("returns typed review and history responses and deduplicates ranking evidence", async () => {
  const repository: DishReviewRepository = {
    getTarget: () => Promise.resolve(null),
    create: () => Promise.resolve(review),
    update: () => Promise.resolve({ ...review, taste: 3 }),
    delete: () => Promise.resolve(true),
    listOwn: () => Promise.resolve([review]),
    listPublic: () => Promise.resolve([review]),
    listEligibleEvidence: () =>
      Promise.resolve([
        { contributorId: "first", review },
        { contributorId: "first", review: { ...review, taste: 1 } },
        { contributorId: "second", review: { ...review, taste: 4 } }
      ])
  };
  const options = context(repository);
  expect(await routeRequest("POST", path, { ...options, body: input })).toEqual({
    statusCode: 201,
    body: { review }
  });
  expect(await routeRequest("GET", `${path}/mine`, options)).toEqual({
    statusCode: 200,
    body: { reviews: [review] }
  });
  expect(await routeRequest("PATCH", `${path}/${id}`, { ...options, body: { taste: 3 } })).toEqual({
    statusCode: 200,
    body: { review: { ...review, taste: 3 } }
  });
  expect(await routeRequest("DELETE", `${path}/${id}`, options)).toEqual({
    statusCode: 200,
    body: { deleted: true }
  });
  const contributing = await listContributingDishReviews(target, repository);
  expect(contributing.map((item) => item.taste)).toEqual([5, 4]);
  const evaluation = evaluateFoodQuality(contributing, "equal", { baseline: 3.5, strength: 3 });
  expect(evaluation.count).toBe(2);
  expect(evaluation.raw).toBeCloseTo(2.9);
  expect(evaluation.bayesian).toBeCloseTo(3.26);
});

it("rejects invalid and inaccessible reviews without exposing details", async () => {
  const options = context(unavailable);
  expect((await routeRequest("POST", path, { ...options, body: {} })).statusCode).toBe(400);
  expect((await routeRequest("POST", path, { ...options, body: input })).statusCode).toBe(404);
  expect((await routeRequest("GET", path, options)).statusCode).toBe(400);
  expect(
    (await routeRequest("PATCH", `${path}/bad`, { ...options, body: { taste: 3 } })).statusCode
  ).toBe(400);
  expect((await routeRequest("PATCH", `${path}/${id}`, { ...options, body: {} })).statusCode).toBe(
    400
  );
  expect(
    (await routeRequest("PATCH", `${path}/${id}`, { ...options, body: { taste: 3 } })).statusCode
  ).toBe(404);
  expect((await routeRequest("DELETE", `${path}/bad`, options)).statusCode).toBe(400);
  expect((await routeRequest("DELETE", `${path}/${id}`, options)).statusCode).toBe(404);
  expect(
    (
      await routeRequest("POST", path, {
        ...options,
        body: input,
        rateLimiter: { consume: () => false }
      })
    ).statusCode
  ).toBe(429);
});

it("returns safe errors when the review database is unavailable", async () => {
  const prisma = new PrismaClient({
    datasourceUrl: "postgresql://test:test@127.0.0.1:1/tasteapp_test?connect_timeout=1"
  });
  const repository = new PrismaDishReviewRepository(prisma);
  try {
    const options = context(repository);
    for (const [method, url, body] of [
      ["POST", path, input],
      ["GET", publicPath, undefined],
      ["GET", `${path}/mine`, undefined],
      ["GET", `${path}/target?restaurantDishId=${id}&locationId=${id}`, undefined],
      ["PATCH", `${path}/${id}`, { taste: 3 }],
      ["DELETE", `${path}/${id}`, undefined]
    ] as const) {
      expect(await routeRequest(method, url, { ...options, body })).toEqual({
        statusCode: 500,
        body: { error: "Internal server error" }
      });
    }
    await expect(listContributingDishReviews(target, repository)).rejects.toThrow();
  } finally {
    await prisma.$disconnect();
  }
});

it("projects anonymized review history without exposing the contributor's private identifier", () => {
  const date = new Date("2026-12-01T12:00:00Z");
  const record = {
    id,
    contributorId: "internal-contributor",
    submissionId: id,
    submissionFingerprint: null,
    ...target,
    taste: 5,
    value: 4,
    portion: 3,
    temperature: 2,
    ingredientQuality: 1,
    note: null,
    verificationState: "unverified" as const,
    rankingEligible: true,
    createdAt: date,
    updatedAt: date,
    contributor: { id: "internal-contributor", tasteAppUserId: null, tasteAppUser: null }
  };
  const dto = toDishReviewDto(record);
  expect(dto).toEqual({ ...review, authorName: null });
  expect(Object.keys(dto)).not.toContain("contributorId");
  expect(
    toDishReviewDto({
      ...record,
      contributor: {
        ...record.contributor,
        tasteAppUserId: id,
        tasteAppUser: { displayName: "Diner" }
      }
    })
  ).toEqual(review);
});

it("resolves a review target only for an authenticated diner with catalog access", async () => {
  const url = `${path}/target?restaurantDishId=${id}&locationId=${id}`;
  const details = {
    ...target,
    name: "Black Garlic Tonkotsu",
    restaurant: "Ramen House",
    location: "Downtown",
    locations: [{ id, name: "Downtown" }]
  };
  expect((await routeRequest("GET", url)).statusCode).toBe(401);
  expect((await routeRequest("GET", `${path}/target`, context(unavailable))).statusCode).toBe(400);
  expect((await routeRequest("GET", url, context(unavailable))).statusCode).toBe(404);
  expect(
    await routeRequest(
      "GET",
      url,
      context({ ...unavailable, getTarget: () => Promise.resolve(details) })
    )
  ).toEqual({ statusCode: 200, body: { target: details } });
});
