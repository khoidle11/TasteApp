import { expect, it } from "vitest";
import { CreateDishReviewInputSchema, UpdateDishReviewInputSchema } from "../src/dish-review.js";

const id = "00000000-0000-4000-8000-000000000001";
const input = {
  restaurantDishId: id,
  locationId: id,
  submissionId: id,
  taste: 5,
  value: 4,
  portion: 3,
  temperature: 2,
  ingredientQuality: 1
};

it("accepts all five integer food-quality signals and optional notes", () => {
  expect(CreateDishReviewInputSchema.parse(input)).toEqual(input);
  expect(CreateDishReviewInputSchema.parse({ ...input, note: "  Good broth.  " }).note).toBe(
    "Good broth."
  );
  for (const value of [0, 6, 1.5, "5", undefined])
    expect(CreateDishReviewInputSchema.safeParse({ ...input, taste: value }).success).toBe(false);
});

it("allows explicit review corrections and rejects empty changes", () => {
  expect(UpdateDishReviewInputSchema.parse({ taste: 3, locationId: id, note: null })).toEqual({
    taste: 3,
    locationId: id,
    note: null
  });
  expect(UpdateDishReviewInputSchema.safeParse({}).success).toBe(false);
  expect(UpdateDishReviewInputSchema.safeParse({ taste: 6 }).success).toBe(false);
  expect(UpdateDishReviewInputSchema.safeParse({ restaurantDishId: id }).success).toBe(false);
});
