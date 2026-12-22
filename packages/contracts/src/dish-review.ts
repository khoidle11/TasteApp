import { z } from "zod";

const FoodQualitySignalSchema = z.number().int().min(1).max(5);
const FoodQualitySignalsSchema = z.object({
  taste: FoodQualitySignalSchema,
  value: FoodQualitySignalSchema,
  portion: FoodQualitySignalSchema,
  temperature: FoodQualitySignalSchema,
  ingredientQuality: FoodQualitySignalSchema
});

export const DishReviewTargetSchema = z
  .object({ restaurantDishId: z.uuid(), locationId: z.uuid() })
  .strict();
export const CreateDishReviewInputSchema = FoodQualitySignalsSchema.extend({
  ...DishReviewTargetSchema.shape,
  submissionId: z.uuid(),
  note: z.string().trim().max(2000).optional()
}).strict();
export const DishReviewSchema = FoodQualitySignalsSchema.extend({
  ...DishReviewTargetSchema.shape,
  id: z.uuid(),
  note: z.string().nullable(),
  authorName: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
});
export type CreateDishReviewInput = z.infer<typeof CreateDishReviewInputSchema>;
export type DishReviewTarget = z.infer<typeof DishReviewTargetSchema>;
export type DishReviewDto = z.infer<typeof DishReviewSchema>;

export const UpdateDishReviewInputSchema = FoodQualitySignalsSchema.partial()
  .extend({
    locationId: z.uuid().optional(),
    note: z.string().trim().max(2000).nullable().optional()
  })
  .strict()
  .refine((input) => Object.values<unknown>(input).some((value) => value !== undefined), {
    error: "Provide at least one change."
  });
export type UpdateDishReviewInput = z.infer<typeof UpdateDishReviewInputSchema>;

export const DishReviewTargetDetailsSchema = DishReviewTargetSchema.extend({
  name: z.string(),
  restaurant: z.string(),
  location: z.string(),
  locations: z.array(z.object({ id: z.uuid(), name: z.string() }))
});
export type DishReviewTargetDetails = z.infer<typeof DishReviewTargetDetailsSchema>;
