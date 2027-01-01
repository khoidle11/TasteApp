import { z } from "zod";

export const DeviceSearchLocationInputSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  source: z.literal("device")
});

export const TypedSearchLocationInputSchema = z.object({
  query: z.string().trim().min(1, { error: "Search Location is required." }),
  source: z.literal("typed")
});

export const SearchLocationInputSchema = z.discriminatedUnion("source", [
  DeviceSearchLocationInputSchema,
  TypedSearchLocationInputSchema
]);

export type DeviceSearchLocationInput = z.infer<typeof DeviceSearchLocationInputSchema>;

export type TypedSearchLocationInput = z.infer<typeof TypedSearchLocationInputSchema>;

export type SearchLocationInput = z.infer<typeof SearchLocationInputSchema>;

const DeviceAreaPointSchema = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180)
});
export const DeviceAreaInputSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("granted"), point: DeviceAreaPointSchema }),
  z.strictObject({ status: z.literal("denied") }),
  z.strictObject({ status: z.literal("unavailable") })
]);
export type DeviceAreaInput = z.infer<typeof DeviceAreaInputSchema>;

export const DeviceAreaResponseSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("resolved"),
    area: z.strictObject({
      kind: z.literal("radius"),
      miles: z.literal(10),
      center: DeviceAreaPointSchema
    }),
    searchLocation: DeviceAreaPointSchema
  }),
  z.strictObject({ status: z.literal("fallback"), reason: z.enum(["denied", "unavailable"]) })
]);
export type DeviceAreaResponse = z.infer<typeof DeviceAreaResponseSchema>;
