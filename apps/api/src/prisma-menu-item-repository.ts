import type { PrismaClient, Prisma } from "@prisma/client";
import type {
  CreateMenuItemInput,
  MenuItemDto,
  MenuItemLocationInput,
  MenuItemSuggestionInput,
  MenuItemTarget
} from "@tasteapp/contracts";
import { apiPrisma } from "./prisma-client.js";
import type { MenuItemRepository } from "./menu-item.js";

type ItemRecord = Prisma.MenuItemGetPayload<{
  include: { restaurantDish: { include: { locations: { include: { proposals: true } } } } };
}>;

function itemInclude(userId: string) {
  return {
    restaurantDish: {
      include: {
        locations: {
          where: {
            OR: [
              { verificationState: "verified" },
              { proposals: { some: { contributorId: userId } } }
            ],
            location: catalogVisibility(userId)
          },
          include: { proposals: { where: { contributorId: userId } } },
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

function proposalData(input: MenuItemLocationInput) {
  return {
    active: input.active,
    ...(input.priceMinMinor !== undefined
      ? {
          priceMinMinor: input.priceMinMinor,
          priceMaxMinor: input.priceMaxMinor ?? null,
          currency: input.currency
        }
      : {}),
    lastSeenAt: input.lastSeenAt ? new Date(input.lastSeenAt) : undefined
  };
}

function facts(location: {
  active: boolean;
  priceMinMinor: number | null;
  priceMaxMinor: number | null;
  currency: string | null;
  lastSeenAt: Date | null;
}) {
  return {
    active: location.active,
    priceMinMinor: location.priceMinMinor,
    priceMaxMinor: location.priceMaxMinor,
    currency: location.currency,
    lastSeenAt: location.lastSeenAt?.toISOString() ?? null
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
    locations: item.restaurantDish.locations.map((location) => {
      const proposal = location.proposals[0];
      const verified = location.verificationState === "verified";
      return {
        locationId: location.locationId,
        ...facts(!verified && proposal ? proposal : location),
        verificationState: location.verificationState,
        ...(verified && proposal ? { pendingProposal: facts(proposal) } : {})
      };
    })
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
                ? {
                    locations: {
                      create: {
                        locationId: input.location.locationId,
                        submittedByTasteAppUserId: userId,
                        proposals: {
                          create: { contributorId: userId, ...proposalData(input.location) }
                        }
                      }
                    }
                  }
                : {})
            }
          }
        },
        include: itemInclude(userId)
      });
      return toDto(item);
    });
  }

  async findTargets(query: string, userId: string): Promise<MenuItemTarget[]> {
    const visibility = catalogVisibility(userId);
    const restaurants = await this.prisma.restaurant.findMany({
      where: { ...visibility, displayName: { contains: query, mode: "insensitive" } },
      select: {
        id: true,
        displayName: true,
        locations: {
          where: visibility,
          select: { id: true, displayName: true, address: true },
          orderBy: [{ displayName: "asc" }, { id: "asc" }]
        }
      },
      orderBy: [{ displayName: "asc" }, { id: "asc" }],
      take: 20
    });
    return restaurants.map((restaurant) => ({
      id: restaurant.id,
      name: restaurant.displayName,
      locations: restaurant.locations.map((location) => ({
        id: location.id,
        name: location.displayName,
        address: location.address
      }))
    }));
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
      await transaction.restaurantDishLocation.createMany({
        data: [{ ...key, submittedByTasteAppUserId: userId }],
        skipDuplicates: true
      });
      const association = await transaction.restaurantDishLocation.findUniqueOrThrow({
        where: { restaurantDishId_locationId: key }
      });
      const proposalKey = { ...key, contributorId: userId };
      const data = proposalData(input);
      await transaction.restaurantDishLocationProposal.upsert({
        where: { restaurantDishId_locationId_contributorId: proposalKey },
        create: {
          ...proposalKey,
          active: input.active ?? association.active,
          priceMinMinor: input.priceMinMinor ?? association.priceMinMinor,
          priceMaxMinor:
            input.priceMinMinor !== undefined
              ? (input.priceMaxMinor ?? null)
              : association.priceMaxMinor,
          currency: input.currency ?? association.currency,
          lastSeenAt: data.lastSeenAt ?? association.lastSeenAt
        },
        update: data
      });
      const result = await transaction.menuItem.findUniqueOrThrow({
        where: { id: itemId },
        include: itemInclude(userId)
      });
      return toDto(result);
    });
  }
}

export const prismaMenuItemRepository = new PrismaMenuItemRepository(apiPrisma);
