import { expect, it, vi } from "vitest";
import { createMobileMenuItemClient, placeOptions } from "../src/menu-item-contribution";

const restaurantId = "00000000-0000-4000-8000-000000000001";
const canonicalDishId = "00000000-0000-4000-8000-000000000002";
const id = "00000000-0000-4000-8000-000000000003";
const restaurantDishId = "00000000-0000-4000-8000-000000000004";
const input = { restaurantId, canonicalDishId, name: "Tonkotsu" };
const item = { ...input, id, restaurantDishId, verificationState: "unverified", locations: [] };
it("sends Menu Item contributions through the mobile authenticated backend client", async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(JSON.stringify({ menuItem: item }), { status: 201 }));
  const client = createMobileMenuItemClient(
    "https://api.example.test/",
    () => Promise.resolve("fixture-token"),
    request
  );
  expect(await client.create(input)).toEqual(item);
  expect(request.mock.calls[0]?.[0]).toBe("https://api.example.test/v1/catalog/menu-items");
  expect(request.mock.calls[0]?.[1]).toMatchObject({
    method: "POST",
    headers: { authorization: "Bearer fixture-token" },
    body: JSON.stringify(input)
  });
  await expect(
    createMobileMenuItemClient(
      "https://api.example.test",
      () => Promise.resolve(null),
      request
    ).create(input)
  ).rejects.toThrow("Sign in");
  expect(request).toHaveBeenCalledTimes(1);
});

it("groups a Chain Candidate under one name and keeps distinct Location choices in distance order", () => {
  const restaurant = {
    id: restaurantId,
    name: "Ramen house",
    chainCandidate: true,
    locations: [
      { id, name: "Wharf", address: "Main St", distanceMiles: 1 },
      { id: restaurantDishId, name: "Airport", address: null, distanceMiles: 8 }
    ]
  };
  const group = placeOptions(restaurant);
  expect(group.heading).toBe("Ramen house · Multiple nearby locations");
  expect(group.choices.map(({ label }) => label)).toEqual([
    "Wharf · Main St · 1.0 mi",
    "Airport · 8.0 mi"
  ]);
  const ordinary = placeOptions({ ...restaurant, chainCandidate: false });
  expect(ordinary.heading).toBeUndefined();
  expect(ordinary.choices[0]?.label).toContain("Ramen house · Wharf");
});
