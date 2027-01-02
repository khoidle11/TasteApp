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

it("keeps separate Food Quality ranks for nearby Locations of one Restaurant", () => {
  const chain = { ...entry, chainCandidate: true };
  const html = renderToStaticMarkup(
    createElement(RankingResults, {
      result: {
        ...result,
        ranked: [
          { ...chain, location: "Hill", miles: 4, rank: 1, average: 5, count: 7 },
          {
            ...chain,
            locationId: "00000000-0000-4000-8000-000000000002",
            rank: 2,
            average: 4,
            count: 9
          },
          {
            ...entry,
            locationId: "00000000-0000-4000-8000-000000000003",
            restaurant: "Other",
            rank: 3,
            average: 3,
            count: 6
          }
        ]
      },
      input,
      search: () => Promise.resolve(),
      pending: false
    })
  );
  expect(html).toMatch(
    /Food Quality #1 · 5.0 \/ 5 · 7 reviews.*Market · Hill.*Food Quality #2 · 4.0 \/ 5 · 9 reviews.*Market · Central/
  );
  expect(html.match(/Multiple nearby locations/g)).toHaveLength(2);
});

it("uses the API graduation state even when the established entry has fewer reviewers", () => {
  const html = renderToStaticMarkup(
    createElement(RankingResults, {
      result: {
        ...result,
        ranked: [
          { ...entry, rank: 1, average: 5, count: 8, emerging: true },
          {
            ...entry,
            locationId: "00000000-0000-4000-8000-000000000002",
            rank: 2,
            average: 4,
            count: 1,
            emerging: false
          }
        ],
        unranked: [{ ...entry, locationId: "00000000-0000-4000-8000-000000000003" }]
      },
      input,
      search: () => Promise.resolve(),
      pending: false
    })
  );
  const rows = html.split("<article").slice(1);
  expect(rows[0]).toContain("8 reviews");
  expect(rows[0]).toContain("Emerging");
  expect(rows[1]).toContain("1 review");
  expect(rows[1]).not.toContain("Emerging");
  expect(rows[2]).toContain("Not yet ranked");
  expect(rows[2]).not.toMatch(/Emerging|Food Quality #|\/ 5/);
});
