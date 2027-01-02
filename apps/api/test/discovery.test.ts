import { expect, it, vi } from "vitest";
import { routeRequest } from "../src/http.js";
import { censusAreas } from "../src/census-areas.js";
import { resolveArea } from "../src/area-resolution.js";

const canonicalDishId = "00000000-0000-4000-8000-000000000001";
const center = { latitude: 40, longitude: -75 };
const state = { GEOID: "42", NAME: "Pennsylvania", STUSAB: "PA", CENTLAT: "40", CENTLON: "-75" };
const city = { ...state, NAME: "Springfield city", GEOID: "4212345", STATE: "42" };
const county = { ...city, NAME: "York County", GEOID: "42133" };
const zip = { ...city, GEOID: "19064" };
const polygon = {
  type: "Polygon",
  coordinates: [
    [
      [-76, 39],
      [-74, 39],
      [-74, 41],
      [-76, 41],
      [-76, 39]
    ],
    [
      [-75.2, 40.1],
      [-75.1, 40.1],
      [-75.1, 40.2],
      [-75.2, 40.2],
      [-75.2, 40.1]
    ]
  ]
};
function provider() {
  const send = vi.fn((url: URL | string) => {
    const { pathname, searchParams } = new URL(String(url));
    const where = searchParams.get("where") ?? "";
    if (searchParams.get("f") === "geojson")
      return Promise.resolve(
        Response.json({
          features: [{ geometry: polygon, properties: { GEOID: where.split("'")[1] } }]
        })
      );
    const data = pathname.includes("State_County/MapServer/0")
      ? [state, { ...state, GEOID: "17", NAME: "Illinois", STUSAB: "IL" }]
      : pathname.includes("State_County") && where.includes("YORK")
        ? [county]
        : pathname.includes("ZCTA") && where.includes("19064")
          ? [zip]
          : pathname.includes("MapServer/4") && where.includes("SPRINGFIELD")
            ? [city, { ...city, GEOID: "1712345", STATE: "17" }]
            : where.includes("4212345")
              ? [city]
              : [];
    return Promise.resolve(Response.json({ features: data.map((attributes) => ({ attributes })) }));
  });
  return { send, areaProvider: censusAreas(send) };
}
const five = { taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 };
const entry = {
  restaurantDishId: canonicalDishId,
  locationId: canonicalDishId,
  name: "Noodles",
  location: "Market",
  restaurant: "Test",
  point: center,
  established: false,
  reviews: [five]
};
const nearby = {
  ...entry,
  locationId: "00000000-0000-4000-8000-000000000002",
  name: "Soup",
  point: { latitude: 40.2, longitude: -75 },
  established: true,
  reviews: [five, five, five]
};
const empty = { ...entry, locationId: "00000000-0000-4000-8000-000000000003", reviews: [] };
function rank(body: unknown, areaProvider = provider().areaProvider) {
  return routeRequest("POST", "/v1/discovery/rankings", {
    body,
    areaProvider,
    discoveryRepository: {
      entries: () =>
        Promise.resolve([
          entry,
          nearby,
          empty,
          { ...entry, name: "Outside", point: { latitude: 40.15, longitude: -75.15 } },
          { ...entry, point: null }
        ])
    }
  });
}

it.each([
  ["19064", "zip"],
  ["York County, PA", "county"],
  ["Pennsylvania", "state"]
])("uses the %s boundary and geographic center", async (query, kind) => {
  const { areaProvider, send } = provider();
  expect(await resolveArea({ query }, areaProvider)).toMatchObject({
    status: "resolved",
    area: { kind },
    searchLocation: center
  });
  expect(await rank({ canonicalDishId, area: { query } }, areaProvider)).toMatchObject({
    body: {
      status: "results",
      origin: center,
      ranked: [
        { name: "Soup", rank: 1, emerging: false, count: 3 },
        { name: "Noodles", rank: 2, emerging: true, count: 1 }
      ],
      unranked: [{ name: "Noodles" }],
      incomplete: true
    }
  });
  expect(send.mock.calls.filter(([url]) => String(url).includes("geojson"))).toHaveLength(1);
});
it("disambiguates names and lets an adjusted point change distances without changing the polygon", async () => {
  const { areaProvider, send } = provider();
  expect(
    await rank({ canonicalDishId, area: { query: "Springfield" } }, areaProvider)
  ).toMatchObject({
    body: {
      status: "ambiguous",
      candidates: [{ label: "Springfield city, IL" }, { label: "Springfield city, PA" }]
    }
  });
  const area = { candidateId: "place:4212345", providerId: areaProvider.id };
  expect(await rank({ canonicalDishId, area, origin: nearby.point }, areaProvider)).toMatchObject({
    body: {
      origin: nearby.point,
      ranked: [
        { name: "Soup", miles: 0 },
        { name: "Noodles", rank: 2, emerging: true, count: 1 }
      ]
    }
  });
  expect(send.mock.calls.map(([url]) => String(url)).join(" ")).not.toContain("40.2");
  expect(await rank({ canonicalDishId, area: { ...area, providerId: "other" } })).toMatchObject({
    body: { status: "invalid" }
  });
});
it("replaces membership with a ten mile device radius and reranks after filtering", async () => {
  expect(await rank({ canonicalDishId, area: { point: center } })).toMatchObject({
    body: { label: "Within 10 miles", ranked: [{ name: "Noodles", rank: 1, average: 5, count: 1 }] }
  });
  expect(
    await rank({ canonicalDishId, area: { point: center, miles: 25 }, menuItem: "noodle" })
  ).toMatchObject({ body: { ranked: [{ name: "Noodles", rank: 1, average: 5, count: 1 }] } });
  expect(
    await rank({ canonicalDishId, area: { point: center, miles: 25 }, menuItem: "pizza" })
  ).toMatchObject({ body: { status: "results", ranked: [], unranked: [] } });
});
it("distinguishes bad input, missing ZIP coverage and provider failures", async () => {
  for (const [query, status] of [
    ["???", "invalid"],
    ["99999", "unsupported"],
    ["Nowhere", "invalid"]
  ]) {
    expect(await rank({ canonicalDishId, area: { query } })).toMatchObject({ body: { status } });
  }
  expect(
    await rank(
      { canonicalDishId, area: { query: "19064" } },
      censusAreas(() => Promise.resolve(Response.json({ error: { code: 500 } })))
    )
  ).toMatchObject({ statusCode: 503, body: { status: "unavailable" } });
  expect(
    await rank({ canonicalDishId, area: { point: { latitude: 91, longitude: 0 } } })
  ).toMatchObject({ statusCode: 400, headers: { "cache-control": "no-store" } });
});
it("handles an absent center and incomplete boundary data explicitly", async () => {
  const missing = censusAreas(() =>
    Promise.resolve(Response.json({ features: [{ attributes: { ...zip, CENTLAT: null } }] }))
  );
  expect(await rank({ canonicalDishId, area: { query: "19064" } }, missing)).toMatchObject({
    body: { status: "missingCenter" }
  });
  expect(
    await rank({ canonicalDishId, area: { query: "19064" }, origin: center }, missing)
  ).toMatchObject({ body: { status: "unavailable" } });
});

it("flags multiple nearby Locations without pooling their evidence", async () => {
  const sites = [entry, nearby].map(({ locationId, point }) => ({
    id: locationId,
    verificationState: "verified",
    ...point
  }));
  const response = await routeRequest("POST", "/v1/discovery/rankings", {
    body: { canonicalDishId, area: { point: center, miles: 25 } },
    discoveryRepository: {
      entries: () => Promise.resolve([entry, nearby].map((item) => ({ ...item, sites })))
    }
  });
  expect(response.body).toMatchObject({
    ranked: [
      { chainCandidate: true, locationId: nearby.locationId, rank: 1, count: 3 },
      { chainCandidate: true, locationId: entry.locationId, rank: 2, count: 1 }
    ]
  });
});
