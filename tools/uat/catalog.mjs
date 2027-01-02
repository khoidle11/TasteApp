import { appendFileSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { exerciseFrontend } from "./frontend.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { PrismaClient } from "@prisma/client";
import { scoreFoodQuality, rankCandidates } from "../../apps/api/dist/food-quality-evaluation.js";
import { geocodeSearchLocation } from "../../apps/api/dist/location-discovery.js";
import { PrismaGeocodingCacheRepository } from "../../apps/api/dist/prisma-location-discovery-repository.js";
import { handleRequest, routeRequest } from "../../apps/api/dist/http.js";
import { menuItemContributionClient } from "../../packages/contracts/dist/index.js";

assert.match(
  process.env.DATABASE_URL ?? "",
  /^postgresql:\/\/tasteapp_test:[a-f0-9]{48}@127\.0\.0\.1:\d+\/tasteapp_test\?schema=public$/
);
const db = new PrismaClient();
const server = createServer(handleRequest);
const evidence = {};
async function prove(ticket, outcomes, verify) {
  await verify();
  (evidence[ticket] ??= []).push(...outcomes);
}

try {
  const rankingDecision = readFileSync("docs/delivery/tst-96-food-quality-evaluation.md", "utf8");
  const five = { taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 };
  const four = { taste: 4, value: 4, portion: 4, temperature: 4, ingredientQuality: 4 };
  const prior = { baseline: 3.5, strength: 3 };
  const established = [
    ...Array.from({ length: 4 }, () => five),
    ...Array.from({ length: 16 }, () => four)
  ];
  await prove(
    "TST-96",
    [
      "A documented formula specifies its inputs, treatment of review count, and tie-breaking, with worked examples and rationale."
    ],
    () => {
      assert.match(rankingDecision, /\(n \* raw \+ 3 \* 3\.5\) \/ \(n \+ 3\)/);
      assert.match(rankingDecision, /Deterministic ties use full precision/);
      assert.match(rankingDecision, /Sparse entries are therefore sensitive/);
      assert.equal(scoreFoodQuality([five]).rankingScore, 3.875);
      assert.equal(scoreFoodQuality([five, five, five]).rankingScore, 4.25);
    }
  );
  await prove(
    "TST-96",
    [
      "Examples demonstrate that more reviews can improve confidence without imposing a strict Emerging-versus-established ordering."
    ],
    () => {
      const entries = [
        { restaurantDishId: "new", locationId: "1", reviews: [five, five, five] },
        { restaurantDishId: "established", locationId: "1", reviews: established }
      ];
      assert.ok(
        scoreFoodQuality(entries[0].reviews).rankingScore >
          scoreFoodQuality(entries[1].reviews).rankingScore
      );
      assert.ok(
        scoreFoodQuality([five]).rankingScore < scoreFoodQuality(entries[1].reviews).rankingScore
      );
    }
  );
  await prove(
    "TST-96",
    [
      "Zero-review, filtering, geographic-boundary, and evidence-eligibility behavior is defined consistently with the product constraints."
    ],
    () => {
      assert.equal(scoreFoodQuality([]).rankingScore, null);
      assert.match(
        rankingDecision,
        /Scores and counts remain unchanged when filters or areas change/
      );
      assert.match(
        rankingDecision,
        /deleted, excluded and superseded reviews must not be supplied/
      );
      const entry = { restaurantDishId: "dish", locationId: "1", reviews: [five] };
      assert.equal(
        rankCandidates([entry], "taste", prior, "bayesian")[0].bayesian,
        rankCandidates(
          [entry, { ...entry, restaurantDishId: "other", reviews: established }],
          "taste",
          prior,
          "bayesian"
        ).find((x) => x.restaurantDishId === "dish").bayesian
      );
    }
  );
  await prove(
    "TST-96",
    [
      "The proposed design has scenario-based validation and clear follow-up implementation and evaluation needs."
    ],
    () => {
      assert.match(rankingDecision, /Reproducible comparison/);
      assert.match(rankingDecision, /TST-13 owns production integration/);
      assert.match(rankingDecision, /not been calibrated against representative real data/);
      assert.ok(
        scoreFoodQuality([five], { baseline: 3.5, strength: 1 }).rankingScore >
          scoreFoodQuality([five]).rankingScore
      );
    }
  );
  await prove(
    "TST-96",
    ["The decision is linked back to TST-28 and the relevant repository documentation."],
    () => {
      assert.match(rankingDecision, /https:\/\/linear\.app\/khoile11\/issue\/TST-28/);
      assert.match(rankingDecision, /\]\(review-ranking-core-tdd-implementation-guide\.md\)/);
      assert.ok(
        readFileSync(
          "docs/delivery/review-ranking-core-tdd-implementation-guide.md",
          "utf8"
        ).includes("TST-96")
      );
    }
  );
  const point = {
    latitude: 40,
    longitude: -75,
    displayLabel: "Test kitchen",
    providerPlaceId: "fixture"
  };
  await prove(
    "TST-8",
    [
      "Geocoding results are cached so repeated lookups do not call the provider again.",
      "Tests verify cached geocoding behavior."
    ],
    async () => {
      let calls = 0;
      const provider = {
        id: "uat",
        async geocode() {
          calls++;
          return point;
        }
      };
      for (const query of [" Test Kitchen ", "test kitchen"]) {
        const result = await geocodeSearchLocation(
          query,
          provider,
          new PrismaGeocodingCacheRepository(db)
        );
        assert.deepEqual(result, point);
      }
      assert.equal(calls, 1);
    }
  );
  for (const [handle, restaurant, location] of [
    ["test-noodles", "verified", "verified"],
    ["test-hidden", "unverified", "verified"],
    ["test-pending", "verified", "unverified"]
  ]) {
    await db.restaurant.create({
      data: {
        displayName: handle,
        urlHandle: handle,
        createdByKind: "SEED",
        verificationState: restaurant,
        locations: {
          create: {
            displayName: "Test kitchen",
            kind: "STANDALONE",
            createdByKind: "SEED",
            verificationState: location,
            latitude: point.latitude,
            longitude: point.longitude
          }
        }
      }
    });
  }
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  async function request(path, status, method = "GET") {
    const result = await fetch(base + path, { method, signal: AbortSignal.timeout(5000) });
    assert.equal(result.status, status);
    assert.match(result.headers.get("x-request-id"), /^[a-f0-9-]{36}$/);
    return result.json();
  }
  const { restaurants } = await request(
    "/v1/catalog/restaurants?searchLatitude=40&searchLongitude=-75",
    200
  );
  assert.deepEqual(
    restaurants.map((row) => row.urlHandle),
    ["test-noodles"]
  );
  assert.equal(restaurants[0].distance.miles, 0);
  await request("/v1/catalog/restaurants?searchLatitude=999&searchLongitude=0", 400);
  await request("/account/me", 401);
  await request("/v1/catalog/submissions", 401, "POST");
  await prove("TST-8", ["Locations can store geocoded latitude and longitude."], () => {
    assert.equal(restaurants[0].location.latitude, point.latitude);
    assert.equal(restaurants[0].location.longitude, point.longitude);
  });
  await prove("TST-8", ["List views can show distance labels from a user-provided location."], () =>
    exerciseFrontend(base)
  );
  await prove(
    "TST-15",
    [
      "Users can search Canonical Dishes by name.",
      "Search behavior is behind a SearchService boundary."
    ],
    async () => {
      const path = "/v1/discovery/dishes";
      const name = "UAT Miso Ramen";
      const hidden = await db.canonicalDish.create({ data: { name } });
      const visible = await db.canonicalDish.create({
        data: { name, verificationState: "verified" },
        select: { id: true, name: true, verificationState: true }
      });
      const results = await request(path + "?q=mISO", 200);
      assert.deepEqual(results.dishes, [visible]);
      assert.deepEqual(await request(path + "?id=" + visible.id, 200), results);
      assert.deepEqual(await request(path + "?id=" + hidden.id, 200), { dishes: [] });
      const alternate = await routeRequest("GET", path + "?q=mISO", {
        searchService: {
          search: async () => [],
          findPublic: async () => []
        }
      });
      assert.deepEqual(alternate, { body: { dishes: [] }, statusCode: 200 });
    }
  );
  await prove(
    "TST-11",
    [
      "Signed-in users can create Menu Items for a Restaurant or Location.",
      "Menu Items can be linked to Canonical Dishes as RestaurantDishes.",
      "Menu Items support active/inactive state, last-known price or price range, and last-seen timestamp.",
      "RestaurantDishes remain location-aware where Location data exists."
    ],
    async () => {
      const authContext = {
        provider: "clerk",
        providerSubject: "uat-menu-contributor",
        displayName: null,
        email: null
      };
      const canonical = await db.canonicalDish.create({
        data: { name: "UAT Tonkotsu", verificationState: "verified" }
      });
      const client = menuItemContributionClient(async (path, body) => {
        const result = await routeRequest(body === undefined ? "GET" : "POST", path, {
          authContext,
          body
        });
        assert.ok(result.statusCode === 200 || result.statusCode === 201);
        return result.body;
      });
      await request("/v1/catalog/menu-items", 401, "POST");
      const target = (await client.restaurants("test-noodles"))[0];
      assert.ok(target && target.locations.length === 1);
      assert.equal((await client.canonicalDishes("UAT Tonkotsu"))[0].id, canonical.id);
      const created = await client.create({
        restaurantId: target.id,
        canonicalDishId: canonical.id,
        name: "Classic Tonkotsu"
      });
      assert.equal(created.canonicalDishId, canonical.id);
      assert.ok(created.restaurantDishId);
      assert.deepEqual(created.locations, []);
      const located = await client.create({
        restaurantId: target.id,
        canonicalDishId: canonical.id,
        name: "Spicy Tonkotsu",
        location: {
          locationId: target.locations[0].id,
          active: true,
          priceMinMinor: 1500,
          priceMaxMinor: 1800,
          currency: "USD",
          lastSeenAt: "2026-12-19T00:00:00.000Z"
        }
      });
      assert.equal(located.locations[0].priceMinMinor, 1500);
      assert.equal(located.locations[0].priceMaxMinor, 1800);
      assert.equal(located.locations[0].lastSeenAt, "2026-12-19T00:00:00.000Z");
      const second = await db.location.create({
        data: {
          restaurantId: target.id,
          displayName: "Airport",
          kind: "STANDALONE",
          verificationState: "verified"
        }
      });
      await client.submitLocation(located.id, {
        locationId: second.id,
        active: true,
        priceMinMinor: 1900,
        currency: "USD"
      });
      const updated = await client.submitLocation(located.id, {
        locationId: target.locations[0].id,
        active: false
      });
      assert.equal(updated.restaurantDishId, located.restaurantDishId);
      assert.equal(
        updated.locations.find((location) => location.locationId === target.locations[0].id).active,
        false
      );
      assert.equal(
        updated.locations.find((location) => location.locationId === second.id).priceMinMinor,
        1900
      );
      assert.equal(
        updated.locations.find((location) => location.locationId === second.id).active,
        true
      );
      assert.equal((await client.suggestions(target.id, "Spicy Tonkotsu"))[0].id, located.id);
    }
  );
  await prove(
    "TST-12",
    [
      "Signed-in users can create Dish Reviews for RestaurantDishes.",
      "Taste, value, portion, temperature, and ingredient quality are required.",
      "Users can edit and delete their own Dish Reviews.",
      "Tests verify missing Food Quality Signals are rejected."
    ],
    async () => {
      const restaurant = await db.restaurant.findUniqueOrThrow({
        where: { urlHandle: "test-noodles" },
        include: { locations: true }
      });
      const canonical = await db.canonicalDish.create({
        data: { name: "UAT Review Target", verificationState: "verified" }
      });
      const item = await db.menuItem.create({
        data: {
          restaurantId: restaurant.id,
          name: "UAT Review Bowl",
          verificationState: "verified",
          restaurantDish: {
            create: {
              canonicalDishId: canonical.id,
              locations: {
                create: { locationId: restaurant.locations[0].id, verificationState: "verified" }
              }
            }
          }
        },
        include: { restaurantDish: true }
      });
      const authContext = {
        provider: "clerk",
        providerSubject: "uat-review-contributor",
        displayName: "UAT diner",
        email: null
      };
      const path = "/v1/dish-reviews";
      const body = {
        restaurantDishId: item.restaurantDish.id,
        locationId: restaurant.locations[0].id,
        submissionId: randomUUID(),
        taste: 5,
        value: 4,
        portion: 3,
        temperature: 4,
        ingredientQuality: 5
      };
      await request(path, 401, "POST");
      for (const field of ["taste", "value", "portion", "temperature", "ingredientQuality"]) {
        const missing = { ...body };
        delete missing[field];
        assert.equal(
          (await routeRequest("POST", path, { authContext, body: missing })).statusCode,
          400
        );
      }
      const created = await routeRequest("POST", path, { authContext, body });
      assert.equal(created.statusCode, 201);
      assert.equal(created.body.review.restaurantDishId, body.restaurantDishId);
      const rankingPath = "/v1/discovery/rankings";
      const rankingInput = {
        canonicalDishId: canonical.id,
        area: { point: { latitude: point.latitude, longitude: point.longitude } }
      };
      const lookup = async (body) => {
        const response = await fetch(base + rankingPath, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(5000)
        });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("cache-control"), "no-store");
        return response.json();
      };
      const local = await lookup(rankingInput);
      assert.equal(local.label, "Within 10 miles");
      assert.equal(local.ranked.length, 1);
      assert.equal(local.ranked[0].average, 4.4);
      assert.equal(local.ranked[0].count, 1);
      assert.equal(local.ranked[0].rank, 1);
      assert.equal(local.ranked[0].miles, 0);
      assert.equal(local.ranked[0].locationId, body.locationId);
      assert.equal("contributorId" in local.ranked[0], false);
      assert.equal("rankingScore" in local.ranked[0], false);
      const outside = await lookup({
        ...rankingInput,
        area: { point: { latitude: 41, longitude: -75 }, miles: 1 }
      });
      assert.equal(outside.status, "results");
      assert.deepEqual(outside.ranked, []);
      assert.deepEqual(outside.unranked, []);
      const reviewPath = `${path}/${created.body.review.id}`;
      const changed = await routeRequest("PATCH", reviewPath, { authContext, body: { taste: 4 } });
      assert.equal(changed.statusCode, 200);
      assert.equal(changed.body.review.taste, 4);
      assert.equal(
        (
          await routeRequest("DELETE", reviewPath, {
            authContext: { ...authContext, providerSubject: "uat-other-contributor" }
          })
        ).statusCode,
        404
      );
      assert.equal((await routeRequest("DELETE", reviewPath, { authContext })).statusCode, 200);
      const publicHistory = await routeRequest(
        "GET",
        `${path}?restaurantDishId=${body.restaurantDishId}&locationId=${body.locationId}`
      );
      assert.deepEqual(publicHistory.body.reviews, []);
      const unreviewed = await lookup(rankingInput);
      assert.deepEqual(unreviewed.ranked, []);
      assert.equal(unreviewed.unranked.length, 1);
      assert.equal(unreviewed.unranked[0].locationId, body.locationId);
      assert.equal("rank" in unreviewed.unranked[0], false);
    }
  );
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, "evidence=" + JSON.stringify(evidence) + "\n");
  }
  console.log(
    "Catalog UAT passed. Verified visibility, distance, invalid coordinates and guest access."
  );
} finally {
  server.close();
  await db.$disconnect();
}
