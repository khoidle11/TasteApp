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
  expect(html).toContain("Use my location");
  expect(html).toMatch(
    /<dialog[^>]*aria-labelledby="location-title".*Use your location\?.*Use my location.*Enter an area instead.*<\/dialog>/s
  );
  expect(html).toContain('aria-busy="true"');
  expect(html).not.toContain('name="area"');
  expect(html).not.toContain("Find places");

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

it("keeps geography and filter setup out of the first results", () => {
  const html = renderToStaticMarkup(
    createElement(RankingResults, {
      result: { ...result, ranked: [{ ...entry, average: 4.4, rank: 1, count: 18 }] },
      input,
      search: vi.fn(),
      pending: false
    })
  );
  expect(html).toContain(">Map</button>");
  expect(html).toContain("Market");
  expect(html).toContain("Food Quality #1");
  for (const label of [
    "Radius",
    "Adjust distance",
    "Pan north",
    "Convenience off",
    "Search this area",
    "Reset map",
    "Apply filter",
    "Menu Item"
  ])
    expect(html).not.toContain(label);
});

it("refreshes only the last settled map view and cancels work on dismissal", async () => {
  const { watchViewport } = await import("../src/results-map");
  vi.useFakeTimers();
  try {
    const search = vi.fn();
    const watch = watchViewport(search);
    const viewport = { north: 42, south: 40, west: -75, east: -73 };
    watch.move(viewport);
    watch.move({ ...viewport, west: 179, east: 181 });
    expect(search).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(search).toHaveBeenCalledExactlyOnceWith({
      viewport: { ...viewport, west: 179, east: -179 }
    });
    watch.move(viewport);
    watch.cancel();
    vi.advanceTimersByTime(400);
    expect(search).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("retains the last successful map and list when a viewport refresh fails", async () => {
  const { rankingUpdate } = await import("../src/dish-rankings");
  const next: RankingInput = {
    canonicalDishId: id,
    area: { viewport: { north: 41, south: 40, west: -76, east: -75 } }
  };
  expect(rankingUpdate(next, { status: "unavailable" }, result)).toEqual({
    retain: true,
    retry: next
  });
});
