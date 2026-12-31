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

it("passes context to nearby lookups and keeps directory proposals separate", async () => {
  const calls: { path: string; body: unknown }[] = [];
  const client = menuItemContributionClient((path, body) => {
    calls.push({ path, body });
    if (path.includes("targets")) return Promise.resolve({ restaurants: [] });
    if (path.includes("canonical-dishes"))
      return Promise.resolve({
        dish: { id: canonicalDishId, name: "Miso ramen", verificationState: "unverified" }
      });
    if (path.includes("address-preview"))
      return Promise.resolve({ status: "matched", address: "123 Main St, Seattle, WA" });
    if (path.includes("directory-proposals"))
      return Promise.resolve({ proposalId: id, verificationState: "unverified" });
    return Promise.resolve({
      submissionId: id,
      restaurantName: "Ramen shop",
      location: { name: "Ramen shop", address: "123 Main St" },
      message: "Thanks",
      verificationState: "unverified"
    });
  });
  await client.restaurants("", { handle: "ramen-shop", origin: { latitude: 47, longitude: -122 } });
  expect(calls[0]?.path).toBe(
    "/v1/catalog/menu-items/targets?q=&handle=ramen-shop&latitude=47&longitude=-122"
  );
  expect((await client.createDishType("Miso ramen")).name).toBe("Miso ramen");
  expect(await client.previewAddress("123 Main")).toEqual({
    status: "matched",
    address: "123 Main St, Seattle, WA"
  });
  expect(
    (
      await client.submitRestaurant({
        restaurantName: "Ramen shop",
        firstLocation: { name: "Ramen shop", kind: "STANDALONE", address: "123 Main St" }
      })
    ).submissionId
  ).toBe(id);
  expect(
    (
      await client.submitDirectoryProposal({
        kind: "restaurant-correction",
        restaurantId,
        locationId,
        restaurantName: "Ramen shop",
        address: "123 Main St"
      })
    ).proposalId
  ).toBe(id);
});
