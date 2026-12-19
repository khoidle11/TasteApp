import { z } from "zod";

export const CanonicalDishInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120)
  })
  .strict();
export const CanonicalDishSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  verificationState: z.enum(["unverified", "verified"])
});
export type CanonicalDish = z.infer<typeof CanonicalDishSchema>;
