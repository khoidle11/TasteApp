import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { DishRankings, RankingResults, loadRankings } from "../src/dish-rankings";
import { POST } from "../app/dishes/area/route";
import type { RankingInput, RankingResponse } from "@tasteapp/contracts";

const id = "00000000-0000-4000-8000-000000000001";
const point = { latitude: 40, longitude: -75 };
const input: RankingInput = { canonicalDishId: id, area: { point } };
const result: Extract<RankingResponse, { status: "results" }> = {
  status: "results",
  label: "Within 10 miles",
  origin: point,
  ranked: [],
  unranked: [],
  incomplete: false
};
const entry = {
  restaurantDishId: id,
  locationId: id,
  name: "Noodles",
  restaurant: "Market",
  location: "Central",
  point,
  miles: 1.2
};
afterEach(() => vi.unstubAllGlobals());
it("offers device permission and a typed fallback before a map", () => {
  const html = renderToStaticMarkup(
    createElement(DishRankings, { dish: { id, name: "Noodles", verificationState: "verified" } })
  );
  expect(html).toContain("Use device location");
  expect(html).toContain("Choose an area");
  expect(html).not.toContain("Adjust distance on map");
});
it("renders approximate distances, the unadjusted average and a separate unranked entry", () => {
  const html = renderToStaticMarkup(
    createElement(RankingResults, {
      result: {
        ...result,
        ranked: [{ ...entry, average: 5, rank: 1, count: 1 }],
        unranked: [{ ...entry, locationId: "00000000-0000-4000-8000-000000000002" }]
      },
      input,
      search: () => Promise.resolve(),
      pending: false
    })
  );
  expect(html).toContain("Distances are approximate");
  expect(html).toContain("Food Quality #1 · 5.0 / 5 · 1 review");
  expect(html).toContain("Not yet ranked");
  expect(html).toContain("About 1.2 mi");
});
it("keeps valid empty results distinct from an outage", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json(result))
    .mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", send);
  const signal = new AbortController().signal;
  expect(await loadRankings(input, signal)).toEqual(result);
  expect(await loadRankings(input, signal)).toEqual({ status: "unavailable" });
  expect(send).toHaveBeenCalledWith(
    "/dishes/area",
    expect.objectContaining({
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      body: JSON.stringify(input)
    })
  );
});
it("rejects query data and only forwards validated JSON to the API", async () => {
  const send = vi.fn().mockResolvedValue(Response.json(result));
  vi.stubGlobal("fetch", send);
  const request = (suffix: string) =>
    new Request("http://localhost/dishes/area" + suffix, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input)
    });
  expect((await POST(request("?latitude=40"))).status).toBe(400);
  const response = await POST(request(""));
  expect(response.headers.get("cache-control")).toEqual("no-store");
  expect(await response.json()).toEqual(result);
  expect(send).toHaveBeenCalledTimes(1);
});

it("offers missing place suggestions only for an empty area without filters", () => {
  const render = (menuItem?: string) =>
    renderToStaticMarkup(
      createElement(RankingResults, {
        result,
        input: { ...input, menuItem },
        search: () => Promise.resolve(),
        pending: false,
        missingPlaceEnabled: true
      })
    );
  expect(render()).toContain("Suggest a missing place");
  expect(render("soup")).toContain("No matching dishes");
  expect(render("soup")).not.toContain("Suggest a missing place");
});

it("starts with a list and separate results map and distance controls", () => {
  const html = renderToStaticMarkup(
    createElement(RankingResults, {
      result,
      input,
      search: () => Promise.resolve(),
      pending: false
    })
  );
  expect(html).toContain('aria-expanded="false">Show results map');
  expect(html).toContain("Adjust distance on map");
  expect(html).not.toContain("Search this area");
});

it("shows the prior places while previewing a new radius and requires confirmation", async () => {
  const { ResultsMap } = await import("../src/results-map");
  const search = vi.fn();
  const html = renderToStaticMarkup(
    createElement(ResultsMap, {
      center: { ...point, latitude: 40.01 },
      applied: point,
      miles: 5,
      places: [entry],
      move: vi.fn(),
      search,
      pending: false
    })
  );
  expect(html).toContain("Area changed");
  expect(html).toContain("5 mi");
  expect(html).toContain("Market");
  expect(html).toContain("Search this area");
  expect(search).not.toHaveBeenCalled();
});

it("replaces the old boundary and origin on map search while retaining the dish and filter", async () => {
  const { mapSearch } = await import("../src/results-map");
  const moved = { latitude: 41, longitude: -74 };
  expect(
    mapSearch({ ...input, area: { query: "Seattle" }, origin: point, menuItem: "Soup" }, moved)
  ).toEqual({
    canonicalDishId: id,
    area: { point: moved, miles: 10 },
    menuItem: "Soup"
  });
  expect(mapSearch({ ...input, area: { point, miles: 5 } }, moved).area).toEqual({
    point: moved,
    miles: 5
  });
});

it("offers single-tap panning without dragging on a touch screen", async () => {
  const { ResultsMap } = await import("../src/results-map");
  const html = renderToStaticMarkup(
    createElement(ResultsMap, {
      center: point,
      applied: point,
      miles: 10,
      places: [],
      move: vi.fn(),
      search: vi.fn(),
      pending: false
    })
  );
  for (const direction of ["north", "south", "east", "west"])
    expect(html).toContain("Pan " + direction);
  expect(html).not.toContain("Area changed");
});
