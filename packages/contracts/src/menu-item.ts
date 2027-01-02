import { z } from "zod";
import { VerificationStateSchema } from "./catalog-submission.js";

export const MenuItemLocationInputSchema = z
  .object({
    locationId: z.uuid(),
    active: z.boolean().optional(),
    priceMinMinor: z.number().int().min(0).max(2_147_483_647).optional(),
    priceMaxMinor: z.number().int().min(0).max(2_147_483_647).optional(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .optional(),
    lastSeenAt: z.iso.datetime().optional()
  })
  .strict()
  .refine((value) => (value.priceMinMinor === undefined) === (value.currency === undefined), {
    error: "Price and currency must be provided together."
  })
  .refine(
    (value) =>
      value.priceMaxMinor === undefined ||
      (value.priceMinMinor !== undefined && value.priceMaxMinor >= value.priceMinMinor),
    { error: "Price range is invalid." }
  );

export const CreateMenuItemInputSchema = z
  .object({
    restaurantId: z.uuid(),
    canonicalDishId: z.uuid(),
    name: z.string().trim().min(1).max(160),
    location: MenuItemLocationInputSchema.optional()
  })
  .strict();

const LocationFactsSchema = z.object({
  active: z.boolean(),
  priceMinMinor: z.number().int().nullable(),
  priceMaxMinor: z.number().int().nullable(),
  currency: z.string().nullable(),
  lastSeenAt: z.iso.datetime().nullable()
});

export const MenuItemLocationSchema = LocationFactsSchema.extend({
  locationId: z.uuid(),
  verificationState: VerificationStateSchema,
  pendingProposal: LocationFactsSchema.optional()
});

export const MenuItemSchema = z.object({
  id: z.uuid(),
  restaurantId: z.uuid(),
  canonicalDishId: z.uuid(),
  restaurantDishId: z.uuid(),
  name: z.string(),
  verificationState: VerificationStateSchema,
  locations: z.array(MenuItemLocationSchema)
});

export type CreateMenuItemInput = z.infer<typeof CreateMenuItemInputSchema>;
export type MenuItemLocationInput = z.infer<typeof MenuItemLocationInputSchema>;
export type MenuItemDto = z.infer<typeof MenuItemSchema>;

export const MenuItemSuggestionInputSchema = z
  .object({ restaurantId: z.uuid(), query: z.string().trim().min(1).max(160) })
  .strict();
export type MenuItemSuggestionInput = z.infer<typeof MenuItemSuggestionInputSchema>;

export const MenuItemTargetQuerySchema = z.string().trim().max(160);
export const MenuItemTargetOptionsSchema = z.object({
  handle: z.string().trim().min(1).max(160).optional(),
  origin: z
    .object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })
    .optional()
});
export type MenuItemTargetOptions = z.infer<typeof MenuItemTargetOptionsSchema>;
export const MenuItemTargetSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  urlHandle: z.string().optional(),
  chainCandidate: z.boolean().optional(),
  locations: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      address: z.string().nullable(),
      distanceMiles: z.number().nonnegative().optional()
    })
  )
});
export type MenuItemTarget = z.infer<typeof MenuItemTargetSchema>;
