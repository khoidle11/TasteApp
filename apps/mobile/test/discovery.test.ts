import { expect, it, vi } from "vitest";
import { searchDishes, loadRankings, rankingRows } from "../src/discovery";

const api = "https://api.example.test";
const id = "00000000-0000-4000-8000-000000000001";

it("searches public dishes without credentials and offers only verified matches", async () => {
  const dish = { id, name: "Fish & chips", verificationState: "verified" };
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ dishes: [dish, { ...dish, verificationState: "unverified" }] })
    );
  expect(await searchDishes(api, "Fish & chips", send)).toEqual([dish]);
  expect(send).toHaveBeenCalledWith(
    api + "/v1/discovery/dishes?q=Fish%20%26%20chips",
    expect.objectContaining({ credentials: "omit" })
  );
});

it("displays server confidence and counts, leaving zero-review locations unranked", async () => {
  const point = { latitude: 40, longitude: -75 };
  const entry = {
    restaurantDishId: id,
    locationId: id,
    point,
    miles: 2,
    restaurant: "Market",
    location: "Center",
    name: "Soup"
  };
  const send = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      status: "results",
      origin: point,
      label: "York",
      incomplete: false,
      ranked: [
        { ...entry, rank: 1, count: 8, average: 5, emerging: true },
        {
          ...entry,
          locationId: "00000000-0000-4000-8000-000000000002",
          rank: 2,
          count: 1,
          average: 4,
          emerging: false
        }
      ],
      unranked: [{ ...entry, locationId: "00000000-0000-4000-8000-000000000003" }]
    })
  );
  const input = { canonicalDishId: id, area: { query: "York" } };
  const result = await loadRankings(api, input, send);
  expect(send).toHaveBeenCalledWith(
    api + "/v1/discovery/rankings",
    expect.objectContaining({ credentials: "omit", method: "POST", body: JSON.stringify(input) })
  );
  if (result.status !== "results") throw new Error("No rankings");
  expect(rankingRows(result)).toMatchObject([
    { quality: "Food Quality #1 · 5.0 / 5 · 8 reviews", badge: "Emerging" },
    { quality: "Food Quality #2 · 4.0 / 5 · 1 review", badge: null },
    { quality: "Not yet ranked", badge: null }
  ]);
});

it("preserves disambiguation choices and distinguishes outages from empty results", async () => {
  const ambiguous = {
    status: "ambiguous",
    providerId: "census",
    candidates: [
      { id: "1", label: "York, PA" },
      { id: "2", label: "York, ME" }
    ]
  };
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(ambiguous))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const input = { canonicalDishId: id, area: { query: "York" } };
  expect(await loadRankings(api, input, send)).toEqual(ambiguous);
  await expect(searchDishes(api, "Soup", send)).rejects.toThrow("Discovery unavailable");
});

it("retains the Food Quality order by default and preserves both ranks in Convenience", () => {
  const point = { latitude: 40, longitude: -75 };
  const entry = {
    restaurantDishId: id,
    locationId: id,
    point,
    miles: 2,
    restaurant: "Market",
    location: "Center",
    name: "Soup",
    rank: 1,
    count: 8,
    average: 5
  };
  const result = {
    status: "results" as const,
    origin: point,
    label: "York",
    incomplete: false,
    ranked: [
      entry,
      { ...entry, locationId: "00000000-0000-4000-8000-000000000002", rank: 2, miles: 1 }
    ],
    unranked: []
  };
  expect(rankingRows(result)[0]?.quality).toContain("Food Quality #1");
  expect(rankingRows(result, true)[0]).toMatchObject({
    quality: "Food Quality #2 · 5.0 / 5 · 8 reviews",
    distance: "Convenience #1 · 1.0 mi"
  });
  expect(rankingRows(result)[0]?.quality).toContain("Food Quality #1");
});
