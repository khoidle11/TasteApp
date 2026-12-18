import { describe, expect, it } from "vitest";

import { DishExperienceCardSchema, HomeViewModelSchema } from "../src/mvp-experience.js";

describe("MVP experience contracts", () => {
  it("keeps rank, distance, and no-asset fallback explicit", () => {
    const card = DishExperienceCardSchema.parse({
      assetAltText: "Spicy tonkotsu ramen in a glossy bowl",
      canonicalDishSlug: "spicy-tonkotsu-ramen",
      distanceLabel: "0.8 mi",
      hasAsset: false,
      highlights: ["Rich broth"],
      id: "restaurant-dish-1",
      isSaved: false,
      locationLabel: "Fremont",
      name: "Spicy tonkotsu ramen",
      priceBand: "$$",
      rank: 1,
      restaurantName: "Kizuki Ramen",
      scoreLabel: "4.8 food quality",
      state: "emerging"
    });

    expect(card.rank).toBe(1);
    expect(card.distanceLabel).toBe("0.8 mi");
    expect(card.hasAsset).toBe(false);
  });

  it("accepts signed-out home state without hiding browse content", () => {
    const home = HomeViewModelSchema.parse({
      cards: [],
      locationLabel: "Near you",
      signedIn: false,
      state: "signed-out"
    });

    expect(home.signedIn).toBe(false);
    expect(home.state).toBe("signed-out");
  });
});
