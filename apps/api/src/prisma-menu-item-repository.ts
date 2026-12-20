import type { PrismaClient, Prisma } from "@prisma/client";
import type {
  CreateMenuItemInput,
  MenuItemDto,
  MenuItemLocationInput,
  MenuItemSuggestionInput
} from "@tasteapp/contracts";
import { apiPrisma } from "./prisma-client.js";
import type { MenuItemRepository } from "./menu-item.js";

type ItemRecord = Prisma.MenuItemGetPayload<{
  include: { restaurantDish: { include: { locations: true } } };
}>;

function itemInclude(userId: string) {
  return {
    restaurantDish: {
      include: {
        locations: {
          where: { ...catalogVisibility(userId), location: catalogVisibility(userId) },
          orderBy: { locationId: "asc" as const }
        }
      }
    }
  } satisfies Prisma.MenuItemInclude;
}

function catalogVisibility(userId: string) {
  return {
    OR: [
      { verificationState: "verified" as const },
      { verificationState: "unverified" as const, submittedByTasteAppUserId: userId }
    ]
  };
}

function locationData(input: MenuItemLocationInput, userId: string) {
  return {
    ...input,
    lastSeenAt: input.lastSeenAt ? new Date(input.lastSeenAt) : undefined,
    submittedByTasteAppUserId: userId
  };
}

function toDto(item: ItemRecord): MenuItemDto {
  if (!item.restaurantDish) throw new Error("RestaurantDish was not created");
  return {
    id: item.id,
    restaurantId: item.restaurantId,
    canonicalDishId: item.restaurantDish.canonicalDishId,
    restaurantDishId: item.restaurantDish.id,
    name: item.name,
    verificationState: item.verificationState,
    locations: item.restaurantDish.locations.map((location) => ({
      locationId: location.locationId,
      active: location.active,
      priceMinMinor: location.priceMinMinor,
      priceMaxMinor: location.priceMaxMinor,
      currency: location.currency,
      lastSeenAt: location.lastSeenAt?.toISOString() ?? null,
      verificationState: location.verificationState
    }))
  };
}

export class PrismaMenuItemRepository implements MenuItemRepository {
  constructor(private readonly prisma: PrismaClient) {}

  create(input: CreateMenuItemInput, userId: string): Promise<MenuItemDto | null> {
    return this.prisma.$transaction(async (transaction) => {
      const visibility = catalogVisibility(userId);
      const restaurant = await transaction.restaurant.findFirst({
        where: { id: input.restaurantId, ...visibility },
        select: { id: true }
      });
      const canonicalDish = await transaction.canonicalDish.findFirst({
        where: { id: input.canonicalDishId, ...visibility },
        select: { id: true }
      });
      if (!restaurant || !canonicalDish) return null;
      if (input.location) {
        const location = await transaction.location.findFirst({
          where: { id: input.location.locationId, restaurantId: restaurant.id, ...visibility },
          select: { id: true }
        });
        if (!location) return null;
      }
      const item = await transaction.menuItem.create({
        data: {
          restaurantId: restaurant.id,
          name: input.name,
          submittedByTasteAppUserId: userId,
          restaurantDish: {
            create: {
              canonicalDishId: canonicalDish.id,
              ...(input.location
                ? { locations: { create: locationData(input.location, userId) } }
                : {})
            }
          }
        },
        include: itemInclude(userId)
      });
      return toDto(item);
    });
  }

  async suggest(input: MenuItemSuggestionInput, userId: string): Promise<MenuItemDto[]> {
    const visibility = catalogVisibility(userId);
    const tokens = input.query.split(/\s+/);
    const items = await this.prisma.menuItem.findMany({
      where: {
        restaurantId: input.restaurantId,
        ...visibility,
        restaurant: visibility,
        restaurantDish: { canonicalDish: visibility },
        AND: tokens.map((token) => ({ name: { contains: token, mode: "insensitive" as const } }))
      },
      include: itemInclude(userId),
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 20
    });
    return items.map(toDto);
  }

  submitLocation(
    itemId: string,
    input: MenuItemLocationInput,
    userId: string
  ): Promise<MenuItemDto | null> {
    return this.prisma.$transaction(async (transaction) => {
      const visibility = catalogVisibility(userId);
      const item = await transaction.menuItem.findFirst({
        where: {
          id: itemId,
          ...visibility,
          restaurant: visibility,
          restaurantDish: { canonicalDish: visibility }
        },
        include: itemInclude(userId)
      });
      if (!item?.restaurantDish) return null;
      const location = await transaction.location.findFirst({
        where: { id: input.locationId, restaurantId: item.restaurantId, ...visibility },
        select: { id: true }
      });
      if (!location) return null;
      const key = { restaurantDishId: item.restaurantDish.id, locationId: location.id };
      const created = await transaction.restaurantDishLocation.createMany({
        data: [{ ...locationData(input, userId), ...key }],
        skipDuplicates: true
      });
      if (created.count === 0) {
        const updated = await transaction.restaurantDishLocation.updateMany({
          where: { ...key, submittedByTasteAppUserId: userId, verificationState: "unverified" },
          data: {
            active: input.active,
            ...(input.priceMinMinor !== undefined
              ? {
                  priceMinMinor: input.priceMinMinor,
                  priceMaxMinor: input.priceMaxMinor ?? null,
                  currency: input.currency
                }
              : {}),
            ...(input.lastSeenAt ? { lastSeenAt: new Date(input.lastSeenAt) } : {})
          }
        });
        if (updated.count === 0) return null;
      }
      const result = await transaction.menuItem.findUniqueOrThrow({
        where: { id: itemId },
        include: itemInclude(userId)
      });
      return toDto(result);
    });
  }
}

export const prismaMenuItemRepository = new PrismaMenuItemRepository(apiPrisma);
