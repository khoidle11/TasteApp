import type { PrismaClient, Prisma } from "@prisma/client";
import type {
  CreateMenuItemInput,
  MenuItemDto,
  MenuItemLocationInput,
  MenuItemSuggestionInput,
  MenuItemTarget,
  MenuItemTargetOptions
} from "@tasteapp/contracts";
import { isChainCandidate } from "./chain-candidate.js";
import { exactMiles } from "./location-discovery.js";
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

  async findTargets(
    query: string,
    userId: string,
    options: MenuItemTargetOptions = {}
  ): Promise<MenuItemTarget[]> {
    const visibility = catalogVisibility(userId);
    const origin = options.origin;
    const nearby = origin && !query && !options.handle;
    const search = { contains: query, mode: "insensitive" as const };
    const longitudeDelta = origin
      ? Math.min(180, 0.16 / Math.max(0.001, Math.abs(Math.cos((origin.latitude * Math.PI) / 180))))
      : 0;
    const west = (origin?.longitude ?? 0) - longitudeDelta;
    const east = (origin?.longitude ?? 0) + longitudeDelta;
    const longitudeRange =
      west < -180
        ? { OR: [{ longitude: { gte: west + 360 } }, { longitude: { lte: east } }] }
        : east > 180
          ? { OR: [{ longitude: { gte: west } }, { longitude: { lte: east - 360 } }] }
          : { longitude: { gte: west, lte: east } };
    const restaurants = await this.prisma.restaurant.findMany({
      where: {
        AND: [
          visibility,
          options.handle
            ? { urlHandle: options.handle }
            : query
              ? {
                  OR: [
                    { displayName: search },
                    {
                      locations: {
                        some: {
                          AND: [visibility, { OR: [{ displayName: search }, { address: search }] }]
                        }
                      }
                    }
                  ]
                }
              : {},
          ...(nearby
            ? [
                {
                  locations: {
                    some: {
                      AND: [
                        visibility,
                        { latitude: { gte: origin.latitude - 0.16, lte: origin.latitude + 0.16 } },
                        longitudeRange
                      ]
                    }
                  }
                }
              ]
            : [])
        ]
      },
      select: {
        id: true,
        displayName: true,
        urlHandle: true,
        verificationState: true,
        locations: {
          where: visibility,
          select: {
            id: true,
            verificationState: true,
            displayName: true,
            address: true,
            latitude: true,
            longitude: true
          },
          orderBy: [{ displayName: "asc" }, { id: "asc" }]
        }
      },
      orderBy: [{ displayName: "asc" }, { id: "asc" }],
      ...(nearby ? {} : { take: 20 })
    });
    const targets = restaurants.map((restaurant) => ({
      id: restaurant.id,
      name: restaurant.displayName,
      urlHandle: restaurant.urlHandle,
      chainCandidate:
        restaurant.verificationState === "verified" && isChainCandidate(restaurant.locations),
      locations: restaurant.locations
        .map((location) => ({
          id: location.id,
          name: location.displayName,
          address: location.address,
          ...(origin && location.latitude != null && location.longitude != null
            ? {
                distanceMiles: exactMiles(origin, {
                  latitude: location.latitude,
                  longitude: location.longitude
                })
              }
            : {})
        }))
        .filter(
          (location) =>
            !origin ||
            query ||
            options.handle !== undefined ||
            (location.distanceMiles !== undefined && location.distanceMiles <= 10)
        )
        .sort((a, b) => (a.distanceMiles ?? Infinity) - (b.distanceMiles ?? Infinity))
    }));
    return targets
      .filter((target) => target.locations.length > 0 || !origin || query || options.handle)
      .sort(
        (a, b) =>
          (a.locations[0]?.distanceMiles ?? Infinity) - (b.locations[0]?.distanceMiles ?? Infinity)
      )
      .slice(0, 20)
      .map((target) => ({
        ...target,
        locations: target.locations.map((location) =>
          location.distanceMiles === undefined
            ? location
            : { ...location, distanceMiles: Math.round(location.distanceMiles * 100) / 100 }
        )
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
