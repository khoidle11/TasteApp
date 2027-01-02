import { z } from "zod";
import { AreaPointSchema } from "./location-discovery.js";

const namedArea = z.union([
  z.strictObject({ query: z.string().trim().min(1).max(100) }),
  z.strictObject({ providerId: z.string().min(1).max(50), candidateId: z.string().min(1).max(32) })
]);
const miles = z.number().int().min(1).max(100);
export const RankingInputSchema = z.strictObject({
  canonicalDishId: z.uuid(),
  area: z.union([namedArea, z.strictObject({ point: AreaPointSchema, miles: miles.optional() })]),
  origin: AreaPointSchema.optional(),
  menuItem: z.string().trim().max(120).optional()
});
export type RankingInput = z.infer<typeof RankingInputSchema>;

const entry = z.strictObject({
  restaurantDishId: z.uuid(),
  locationId: z.uuid(),
  restaurant: z.string(),
  chainCandidate: z.boolean().optional(),
  location: z.string(),
  name: z.string(),
  point: AreaPointSchema,
  miles: z.number().nonnegative()
});
export const RankingResponseSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("invalid") }),
  z.strictObject({ status: z.literal("unavailable") }),
  z.strictObject({ status: z.literal("unsupported") }),
  z.strictObject({ status: z.literal("missingCenter"), label: z.string() }),
  z.strictObject({
    status: z.literal("ambiguous"),
    providerId: z.string(),
    candidates: z.array(z.strictObject({ id: z.string(), label: z.string() })).min(2)
  }),
  z.strictObject({
    status: z.literal("results"),
    label: z.string(),
    origin: AreaPointSchema,
    ranked: z.array(
      entry.extend({
        rank: z.int().positive(),
        emerging: z.boolean().optional(),
        average: z.number().min(1).max(5),
        count: z.int().positive()
      })
    ),
    unranked: z.array(entry),
    incomplete: z.boolean()
  })
]);
export type RankingResponse = z.infer<typeof RankingResponseSchema>;
