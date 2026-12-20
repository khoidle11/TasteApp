import { expect, it } from "vitest";
import {
  buildMenuItemLocationFacts,
  menuItemContributionClient
} from "../src/menu-item-contribution.js";

const restaurantId = "00000000-0000-4000-8000-000000000001";
const canonicalDishId = "00000000-0000-4000-8000-000000000002";
const id = "00000000-0000-4000-8000-000000000003";
const restaurantDishId = "00000000-0000-4000-8000-000000000004";
const locationId = "00000000-0000-4000-8000-000000000005";
const input = { restaurantId, canonicalDishId, name: "Spicy ramen" };
const item = { ...input, id, restaurantDishId, verificationState: "unverified", locations: [] };
const facts = {
  locationId,
  active: false,
  price: "15.25",
  maxPrice: "19",
  currency: "usd",
  lastSeen: "2026-12-19"
};

it("uses real catalog endpoints and validates results for both clients", async () => {
  const calls: { path: string; body: unknown }[] = [];
  const client = menuItemContributionClient((path, body) => {
    calls.push({ path, body });
    if (path.includes("targets"))
      return Promise.resolve({
        restaurants: [
          {
            id: restaurantId,
            name: "Ramen shop",
            locations: [{ id: locationId, name: "Downtown", address: null }]
          }
        ]
      });
    if (path.includes("canonical-dishes"))
      return Promise.resolve({
        suggestions: [{ id: canonicalDishId, name: "Ramen", verificationState: "verified" }]
      });
    if (path.includes("suggestions")) return Promise.resolve({ suggestions: [item] });
    return Promise.resolve({ menuItem: item });
  });
  expect((await client.restaurants("Ramen shop"))[0]?.id).toBe(restaurantId);
  expect((await client.canonicalDishes("Ramen"))[0]?.id).toBe(canonicalDishId);
  expect(await client.suggestions(restaurantId, "Spicy ramen")).toEqual([item]);
  expect(await client.create(input)).toEqual(item);
  expect(await client.submitLocation(id, { locationId, active: true })).toEqual(item);
  expect(calls).toEqual([
    { path: "/v1/catalog/menu-items/targets?q=Ramen%20shop", body: undefined },
    { path: "/v1/catalog/canonical-dishes/suggestions?q=Ramen", body: undefined },
    {
      path: `/v1/catalog/menu-items/suggestions?restaurantId=${restaurantId}&q=Spicy+ramen`,
      body: undefined
    },
    { path: "/v1/catalog/menu-items", body: input },
    { path: `/v1/catalog/menu-items/${id}/locations`, body: { locationId, active: true } }
  ]);
});

it("validates price ranges and optional dates without fabricating Location facts", () => {
  expect(buildMenuItemLocationFacts({ ...facts, locationId: "" })).toBeUndefined();
  expect(buildMenuItemLocationFacts(facts)).toMatchObject({
    locationId,
    active: false,
    priceMinMinor: 1525,
    priceMaxMinor: 1900,
    currency: "USD",
    lastSeenAt: "2026-12-19T00:00:00.000Z"
  });
  expect(
    buildMenuItemLocationFacts({ ...facts, price: "", maxPrice: "", lastSeen: "" })
  ).toMatchObject({ locationId, active: false });
  for (const value of ["12.345", "abc"])
    expect(() => buildMenuItemLocationFacts({ ...facts, price: value })).toThrow();
  for (const value of ["2026-02-30", "2026-99-01", "tomorrow"])
    expect(() => buildMenuItemLocationFacts({ ...facts, lastSeen: value })).toThrow();
});
