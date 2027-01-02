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

it("accepts only a bounded map viewport without a competing search area", () => {
  const viewport = { north: 41, south: 40, west: -76, east: -75 };
  const valid = (area: unknown) => RankingInputSchema.safeParse({ canonicalDishId, area }).success;
  expect(valid({ viewport })).toBe(true);
  expect(valid({ viewport: { ...viewport, west: 179, east: -179 } })).toBe(true);
  for (const bounds of [
    { north: 40 },
    { south: 42 },
    { east: -76 },
    { north: 91 },
    { west: -181 },
    { west: -180, east: 180 }
  ])
    expect(valid({ viewport: { ...viewport, ...bounds } })).toBe(false);
  expect(valid({ viewport, point })).toBe(false);
});
