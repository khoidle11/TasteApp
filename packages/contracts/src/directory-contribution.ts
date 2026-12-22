import { z } from "zod";
import { LocationKindSchema } from "./catalog-submission.js";
import { MenuItemLocationInputSchema } from "./menu-item.js";
const locationFields = z.object({
  name: z.string().trim().min(1).max(160),
  address: z.string().trim().min(1).max(400),
  kind: LocationKindSchema,
  websiteUrl: z.url().optional()
});
export const DirectoryProposalSchema = z.discriminatedUnion("kind", [
  z
    .object({ kind: z.literal("add-location"), restaurantId: z.uuid(), location: locationFields })
    .strict(),
  z
    .object({
      kind: z.literal("restaurant-correction"),
      restaurantId: z.uuid(),
      locationId: z.uuid(),
      restaurantName: z.string().trim().min(1).max(160),
      address: z.string().trim().min(1).max(400),
      note: z.string().trim().max(1000).optional()
    })
    .strict(),
  z
    .object({
      kind: z.literal("menu-correction"),
      restaurantId: z.uuid(),
      menuItemId: z.uuid(),
      name: z.string().trim().min(1).max(160),
      location: MenuItemLocationInputSchema.optional(),
      note: z.string().trim().max(1000).optional()
    })
    .strict()
]);
export const DirectoryProposalResponseSchema = z.object({
  proposalId: z.uuid(),
  verificationState: z.literal("unverified")
});
export const AddressPreviewInputSchema = z
  .object({ address: z.string().trim().min(1).max(400) })
  .strict();
export const AddressPreviewSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("matched"),
    address: z.string().min(1),
    coordinates: z
      .object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })
      .optional()
  }),
  z.object({ status: z.literal("not-found") }),
  z.object({ status: z.literal("unavailable") })
]);
export type DirectoryProposalInput = z.infer<typeof DirectoryProposalSchema>;
export type DirectoryProposalResponse = z.infer<typeof DirectoryProposalResponseSchema>;
export type AddressPreview = z.infer<typeof AddressPreviewSchema>;
