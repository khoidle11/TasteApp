import {
  CanonicalDishSchema,
  CanonicalDishInputSchema,
  type CanonicalDish
} from "@tasteapp/contracts";

export type SearchService = {
  search(name: string): Promise<CanonicalDish[]>;
  findPublic(id: string): Promise<CanonicalDish[]>;
};

export async function searchPublicDishes(
  { id, query }: { id: string | null; query: string | null },
  service: SearchService
) {
  let results: CanonicalDish[];
  if (id) {
    if (!CanonicalDishSchema.shape.id.safeParse(id).success) return [];
    results = await service.findPublic(id);
  } else {
    const parsed = CanonicalDishInputSchema.safeParse({ name: query });
    if (!parsed.success || (query && query.length > 120)) return null;
    results = await service.search(parsed.data.name);
  }
  return CanonicalDishSchema.array()
    .parse(results)
    .filter((dish) => dish.verificationState === "verified" && (!id || dish.id === id));
}
