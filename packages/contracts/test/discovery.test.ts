import { expect, it } from "vitest";
import { RankingInputSchema, RankingResponseSchema } from "../src/index.js";

const canonicalDishId = "00000000-0000-4000-8000-000000000001";
const point = { latitude: 40, longitude: -75 };
it("requires a single typed area and a bounded origin", () => {
  for (const area of [
    { query: "Seattle" },
    { point },
    { candidateId: "city:1", providerId: "provider" }
  ])
    expect(RankingInputSchema.safeParse({ canonicalDishId, area, origin: point }).success).toBe(
      true
    );
  for (const area of [
    { query: " " },
    { point, miles: 0 },
    { point, miles: 101 },
    { point, query: "Seattle" },
    { candidateId: "1" },
    { point: { ...point, longitude: 181 } }
  ])
    expect(RankingInputSchema.safeParse({ canonicalDishId, area }).success).toBe(false);
});
it("distinguishes an empty result from failure and rejects unexpected private fields", () => {
  const result = {
    status: "results",
    label: "Seattle",
    origin: point,
    ranked: [],
    unranked: [],
    incomplete: false
  };
  expect(RankingResponseSchema.parse(result)).toEqual(result);
  expect(RankingResponseSchema.safeParse({ ...result, contributorId: "private" }).success).toBe(
    false
  );
  expect(RankingResponseSchema.safeParse({ status: "unavailable" }).success).toBe(true);
});

it("accepts a chain flag without exposing other Locations", () => {
  const item = {
    restaurantDishId: canonicalDishId,
    locationId: canonicalDishId,
    restaurant: "Market",
    location: "Central",
    name: "Ramen",
    point,
    miles: 1,
    chainCandidate: true
  };
  const result = {
    status: "results",
    label: "City",
    origin: point,
    ranked: [],
    unranked: [item],
    incomplete: false
  };
  expect(RankingResponseSchema.parse(result)).toEqual(result);
  for (const fields of [{ chainCandidate: "yes" }, { sites: [] }])
    expect(
      RankingResponseSchema.safeParse({ ...result, unranked: [{ ...item, ...fields }] }).success
    ).toBe(false);
});
