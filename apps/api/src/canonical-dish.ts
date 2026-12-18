import { CanonicalDishInputSchema, type CanonicalDish } from "@tasteapp/contracts";

export type CanonicalDishRepository = {
  create(name: string, userId: string): Promise<CanonicalDish>;
  search(query: string, userId?: string): Promise<CanonicalDish[]>;
};

export class CanonicalDishValidationError extends Error {}

export async function createCanonicalDish(
  input: unknown,
  userId: string,
  repository: CanonicalDishRepository
): Promise<CanonicalDish> {
  const parsed = CanonicalDishInputSchema.safeParse(input);
  if (!parsed.success) throw new CanonicalDishValidationError("Canonical Dish name is invalid.");
  return repository.create(parsed.data.name, userId);
}

export async function searchCanonicalDishes(
  query: string | null,
  userId: string | undefined,
  repository: CanonicalDishRepository
): Promise<CanonicalDish[]> {
  const parsed = CanonicalDishInputSchema.safeParse({ name: query });
  if (!parsed.success) throw new CanonicalDishValidationError("Search name is invalid.");
  return repository.search(parsed.data.name, userId);
}
