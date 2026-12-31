import { describe, expect, it } from "vitest";
import { CreateMenuItemInputSchema, MenuItemLocationInputSchema } from "../src/menu-item.js";

const restaurantId = "00000000-0000-4000-8000-000000000001";
const canonicalDishId = "00000000-0000-4000-8000-000000000002";
const locationId = "00000000-0000-4000-8000-000000000003";

describe("Menu Item contributions", () => {
  it("keeps the actual menu name and allows a Restaurant-level submission", () => {
    expect(
      CreateMenuItemInputSchema.parse({
        restaurantId,
        canonicalDishId,
        name: " Spicy Tonkotsu Ramen "
      })
    ).toEqual({ restaurantId, canonicalDishId, name: "Spicy Tonkotsu Ramen" });
  });

  it("accepts optional independent Location facts and valid price ranges", () => {
    expect(MenuItemLocationInputSchema.parse({ locationId })).toEqual({ locationId });
    expect(
      MenuItemLocationInputSchema.parse({
        locationId,
        active: false,
        priceMinMinor: 1500,
        priceMaxMinor: 1900,
        currency: "USD",
        lastSeenAt: "2026-12-18T12:00:00.000Z"
      })
    ).toEqual({
      locationId,
      active: false,
      priceMinMinor: 1500,
      priceMaxMinor: 1900,
      currency: "USD",
      lastSeenAt: "2026-12-18T12:00:00.000Z"
    });
  });

  it.each([
    { priceMinMinor: 1500 },
    { currency: "USD" },
    { priceMaxMinor: 1500 },
    { priceMinMinor: 1500, priceMaxMinor: 1000, currency: "USD" },
    { priceMinMinor: -1, currency: "USD" },
    { priceMinMinor: 1.5, currency: "USD" },
    { priceMinMinor: 1000, currency: "usd" }
  ])("rejects invalid price facts %j", (facts) => {
    expect(MenuItemLocationInputSchema.safeParse({ locationId, ...facts }).success).toBe(false);
  });
});
