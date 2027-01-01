import { z } from "zod";
import {
  DishReviewSchema,
  DishReviewTargetDetailsSchema,
  type DishReviewTarget,
  type CreateDishReviewInput,
  type UpdateDishReviewInput
} from "./dish-review.js";

export type DishReviewTransport = (
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown
) => Promise<unknown>;
const base = "/v1/dish-reviews";
export const reviewSignals = [
  { key: "taste", title: "How did it taste?", low: "Disappointing", high: "Incredible" },
  { key: "value", title: "Was it worth the price?", low: "Poor value", high: "Great value" },
  { key: "portion", title: "How was the portion?", low: "Unsatisfying", high: "Perfect" },
  { key: "temperature", title: "How was the temperature?", low: "Way off", high: "Just right" },
  {
    key: "ingredientQuality",
    title: "How were the ingredients?",
    low: "Poor quality",
    high: "Excellent"
  }
] as const;
export type ReviewRatings = Pick<CreateDishReviewInput, (typeof reviewSignals)[number]["key"]>;
export function dishReviewClient(request: DishReviewTransport) {
  return {
    async target(target: DishReviewTarget) {
      const query = new URLSearchParams(target);
      return z
        .object({ target: DishReviewTargetDetailsSchema })
        .parse(await request(`${base}/target?${query.toString()}`, "GET")).target;
    },
    async create(input: CreateDishReviewInput) {
      return z.object({ review: DishReviewSchema }).parse(await request(base, "POST", input))
        .review;
    },
    async mine() {
      return z
        .object({ reviews: z.array(DishReviewSchema) })
        .parse(await request(`${base}/mine`, "GET")).reviews;
    },
    async update(id: string, input: UpdateDishReviewInput) {
      return z
        .object({ review: DishReviewSchema })
        .parse(await request(`${base}/${encodeURIComponent(id)}`, "PATCH", input)).review;
    },
    async remove(id: string) {
      return z
        .object({ deleted: z.literal(true) })
        .parse(await request(`${base}/${encodeURIComponent(id)}`, "DELETE"));
    }
  };
}
