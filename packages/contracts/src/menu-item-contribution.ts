import { z } from "zod";
import { CanonicalDishInputSchema, CanonicalDishSchema } from "./canonical-dish.js";
import {
  CreateMenuItemInputSchema,
  MenuItemLocationInputSchema,
  MenuItemSchema,
  MenuItemTargetSchema,
  type CreateMenuItemInput,
  type MenuItemLocationInput,
  type MenuItemTargetOptions
} from "./menu-item.js";

import {
  AddressPreviewSchema,
  DirectoryProposalResponseSchema,
  DirectoryProposalSchema,
  type DirectoryProposalInput
} from "./directory-contribution.js";
import {
  CatalogSubmissionConfirmationSchema,
  SubmitRestaurantWithFirstLocationInputSchema,
  type SubmitRestaurantWithFirstLocationInput
} from "./catalog-submission.js";

export type MenuItemContributionTransport = (path: string, body?: unknown) => Promise<unknown>;

export function menuItemContributionClient(request: MenuItemContributionTransport) {
  return {
    async restaurants(query: string, options: MenuItemTargetOptions = {}) {
      const path = `/v1/catalog/menu-items/targets?q=${encodeURIComponent(query)}${options.handle ? `&handle=${encodeURIComponent(options.handle)}` : ""}${options.origin ? `&latitude=${String(options.origin.latitude)}&longitude=${String(options.origin.longitude)}` : ""}`;
      return z.object({ restaurants: z.array(MenuItemTargetSchema) }).parse(await request(path))
        .restaurants;
    },
    async canonicalDishes(query: string) {
      return z
        .object({ suggestions: z.array(CanonicalDishSchema) })
        .parse(
          await request(`/v1/catalog/canonical-dishes/suggestions?q=${encodeURIComponent(query)}`)
        ).suggestions;
    },
    async createDishType(name: string) {
      return z
        .object({ dish: CanonicalDishSchema })
        .parse(
          await request("/v1/catalog/canonical-dishes", CanonicalDishInputSchema.parse({ name }))
        ).dish;
    },
    async previewAddress(address: string) {
      return AddressPreviewSchema.parse(await request("/v1/catalog/address-preview", { address }));
    },
    async submitRestaurant(input: SubmitRestaurantWithFirstLocationInput) {
      return CatalogSubmissionConfirmationSchema.parse(
        await request(
          "/v1/catalog/submissions",
          SubmitRestaurantWithFirstLocationInputSchema.parse(input)
        )
      );
    },
    async submitDirectoryProposal(input: DirectoryProposalInput) {
      return DirectoryProposalResponseSchema.parse(
        await request("/v1/catalog/directory-proposals", DirectoryProposalSchema.parse(input))
      );
    },
    async suggestions(restaurantId: string, name: string) {
      const query = new URLSearchParams({ restaurantId, q: name });
      return z
        .object({ suggestions: z.array(MenuItemSchema) })
        .parse(await request(`/v1/catalog/menu-items/suggestions?${query.toString()}`)).suggestions;
    },
    async create(input: CreateMenuItemInput) {
      return z
        .object({ menuItem: MenuItemSchema })
        .parse(await request("/v1/catalog/menu-items", CreateMenuItemInputSchema.parse(input)))
        .menuItem;
    },
    async submitLocation(itemId: string, input: MenuItemLocationInput) {
      return z
        .object({ menuItem: MenuItemSchema })
        .parse(
          await request(
            `/v1/catalog/menu-items/${encodeURIComponent(itemId)}/locations`,
            MenuItemLocationInputSchema.parse(input)
          )
        ).menuItem;
    }
  };
}

export type MenuItemContributionFacts = {
  locationId: string;
  active: boolean;
  price: string;
  maxPrice: string;
  currency: string;
  lastSeen: string;
};

function minorUnits(value: string): number | undefined {
  const text = value.trim();
  if (!text) return undefined;
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    throw new Error("Enter prices with up to two decimal places.");
  return Math.round(Number(text) * 100);
}

export function buildMenuItemLocationFacts(
  facts: MenuItemContributionFacts
): MenuItemLocationInput | undefined {
  if (!facts.locationId) return undefined;
  const priceMinMinor = minorUnits(facts.price);
  const priceMaxMinor = minorUnits(facts.maxPrice);
  let lastSeenAt: string | undefined;
  if (facts.lastSeen) {
    const date = new Date(`${facts.lastSeen}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(facts.lastSeen) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== facts.lastSeen
    )
      throw new Error("Enter a valid date (YYYY-MM-DD).");
    lastSeenAt = date.toISOString();
  }
  return MenuItemLocationInputSchema.parse({
    locationId: facts.locationId,
    active: facts.active,
    priceMinMinor,
    priceMaxMinor,
    currency: priceMinMinor === undefined ? undefined : facts.currency.trim().toUpperCase(),
    lastSeenAt
  });
}
