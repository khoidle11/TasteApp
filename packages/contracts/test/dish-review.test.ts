import { expect, it } from "vitest";
import { dishReviewClient, reviewSignals } from "../src/dish-review-client.js";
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

it("uses typed target, submission, history, correction and removal requests", async () => {
  const target = { restaurantDishId: id, locationId: id };
  const details = {
    ...target,
    name: "Classic Tonkotsu",
    restaurant: "Ramen House",
    location: "Downtown",
    locations: [{ id, name: "Downtown" }]
  };
  const review = {
    ...input,
    id,
    note: null,
    authorName: "Diner",
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z"
  };
  const dto = {
    ...target,
    id,
    taste: 5,
    value: 4,
    portion: 3,
    temperature: 2,
    ingredientQuality: 1,
    note: null,
    authorName: "Diner",
    createdAt: review.createdAt,
    updatedAt: review.updatedAt
  };
  const calls: { path: string; method: string; body: unknown }[] = [];
  const client = dishReviewClient((path, method, body) => {
    calls.push({ path, method, body });
    if (path.includes("/target?")) return Promise.resolve({ target: details });
    if (path.endsWith("/mine")) return Promise.resolve({ reviews: [review] });
    if (method === "DELETE") return Promise.resolve({ deleted: true });
    if (method === "PATCH") return Promise.resolve({ review: { ...review, taste: 3 } });
    return Promise.resolve({ review });
  });
  expect(await client.target(target)).toEqual(details);
  expect(await client.create(input)).toEqual(dto);
  expect(await client.mine()).toEqual([dto]);
  expect(await client.update(id, { taste: 3 })).toEqual({ ...dto, taste: 3 });
  expect(await client.remove(id)).toEqual({ deleted: true });
  expect(calls).toEqual([
    {
      path: `/v1/dish-reviews/target?restaurantDishId=${id}&locationId=${id}`,
      method: "GET",
      body: undefined
    },
    { path: "/v1/dish-reviews", method: "POST", body: input },
    { path: "/v1/dish-reviews/mine", method: "GET", body: undefined },
    { path: `/v1/dish-reviews/${id}`, method: "PATCH", body: { taste: 3 } },
    { path: `/v1/dish-reviews/${id}`, method: "DELETE", body: undefined }
  ]);
  expect(reviewSignals.map((signal) => signal.key)).toEqual([
    "taste",
    "value",
    "portion",
    "temperature",
    "ingredientQuality"
  ]);
});
