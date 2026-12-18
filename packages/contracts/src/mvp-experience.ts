import { z } from "zod";

export const ExperienceStateSchema = z.enum([
  "default",
  "pressed",
  "focus",
  "disabled",
  "loading",
  "success",
  "error",
  "empty",
  "signed-out",
  "unverified",
  "emerging",
  "thin-data",
  "partial-match",
  "no-location",
  "missing-price",
  "no-reviews"
]);

export const DishExperienceCardSchema = z.object({
  assetAltText: z.string(),
  canonicalDishSlug: z.string().min(1),
  distanceLabel: z.string().nullable(),
  hasAsset: z.boolean(),
  highlights: z.array(z.string()),
  id: z.string().min(1),
  isSaved: z.boolean(),
  name: z.string().min(1),
  priceBand: z.string().nullable(),
  rank: z.number().int().positive().nullable(),
  restaurantName: z.string().min(1),
  scoreLabel: z.string().nullable(),
  state: ExperienceStateSchema,
  locationLabel: z.string().min(1)
});

export const HomeViewModelSchema = z.object({
  cards: z.array(DishExperienceCardSchema),
  locationLabel: z.string(),
  state: ExperienceStateSchema,
  signedIn: z.boolean()
});

export const CanonicalDishSearchResultsViewModelSchema = z.object({
  cards: z.array(DishExperienceCardSchema),
  query: z.string(),
  searchLocationLabel: z.string().nullable(),
  state: ExperienceStateSchema,
  signedIn: z.boolean()
});

export const RestaurantDishRankingViewModelSchema = z.object({
  cards: z.array(DishExperienceCardSchema),
  canonicalDishName: z.string().min(1),
  selectedFilter: z.string(),
  state: ExperienceStateSchema
});

export const RestaurantDishDetailViewModelSchema = z.object({
  card: DishExperienceCardSchema,
  reviewCount: z.number().int().nonnegative(),
  state: ExperienceStateSchema,
  summary: z.string(),
  signedIn: z.boolean()
});

export const RestaurantPageViewModelSchema = z.object({
  locations: z.array(z.string()),
  restaurantName: z.string().min(1),
  state: ExperienceStateSchema,
  knownDishes: z.array(DishExperienceCardSchema)
});

export type ExperienceState = z.infer<typeof ExperienceStateSchema>;
export type DishExperienceCard = z.infer<typeof DishExperienceCardSchema>;
export type HomeViewModel = z.infer<typeof HomeViewModelSchema>;
export type CanonicalDishSearchResultsViewModel = z.infer<
  typeof CanonicalDishSearchResultsViewModelSchema
>;
export type RestaurantDishRankingViewModel = z.infer<typeof RestaurantDishRankingViewModelSchema>;
export type RestaurantDishDetailViewModel = z.infer<typeof RestaurantDishDetailViewModelSchema>;
export type RestaurantPageViewModel = z.infer<typeof RestaurantPageViewModelSchema>;
