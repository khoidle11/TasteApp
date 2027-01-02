import { isChainCandidate } from "./chain-candidate.js";
import { exactMiles, type SearchLocationPoint } from "./location-discovery.js";
import { Prisma, type PrismaClient } from "@prisma/client";
import { apiPrisma } from "./prisma-client.js";
import { randomUUID } from "node:crypto";

import type { SubmitRestaurantWithFirstLocationInput } from "@tasteapp/contracts";

import {
  nextRestaurantUrlHandle,
  toRestaurantUrlHandle,
  type CatalogSubmissionRepository,
  type PublicCatalogRestaurant,
  type Submitter
} from "./catalog-submission.js";

export class PrismaCatalogSubmissionRepository implements CatalogSubmissionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createRestaurantWithFirstLocation(
    input: SubmitRestaurantWithFirstLocationInput,
    submitter: Submitter,
    submissionFingerprint: string,
    submissionFingerprintBucket: string
  ): Promise<{ submissionId: string }> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await this.createRestaurantWithFirstLocationAttempt(
          input,
          submitter,
          submissionFingerprint,
          submissionFingerprintBucket
        );
      } catch (error) {
        if (isUniqueSubmissionFingerprintError(error)) {
          const existingSubmission = await this.findSubmissionByFingerprint(
            submitter,
            submissionFingerprint,
            submissionFingerprintBucket
          );

          if (existingSubmission) {
            return existingSubmission;
          }
        }

        if (!isUniqueUrlHandleError(error)) {
          throw error;
        }
      }
    }

    throw new Error("Unable to allocate a unique Restaurant URL handle.");
  }

  async findRecentRestaurantWithFirstLocationSubmission(
    submitter: Submitter,
    submissionFingerprint: string,
    submittedAfter: Date
  ): Promise<{ submissionId: string } | null> {
    const restaurant = await this.prisma.restaurant.findFirst({
      orderBy: {
        createdAt: "desc"
      },
      select: {
        id: true
      },
      where: {
        createdAt: {
          gte: submittedAfter
        },
        submissionFingerprint,
        submittedByTasteAppUserId: submitter.id,
        verificationState: "unverified"
      }
    });

    return restaurant ? { submissionId: restaurant.id } : null;
  }

  private async createRestaurantWithFirstLocationAttempt(
    input: SubmitRestaurantWithFirstLocationInput,
    submitter: Submitter,
    submissionFingerprint: string,
    submissionFingerprintBucket: string
  ): Promise<{ submissionId: string }> {
    const restaurantId = randomUUID();
    const readableUrlHandle = toRestaurantUrlHandle(input.restaurantName);
    const existingRestaurants = await this.prisma.restaurant.findMany({
      select: {
        urlHandle: true
      },
      where: readableUrlHandle
        ? {
            OR: [
              {
                urlHandle: readableUrlHandle
              },
              {
                urlHandle: {
                  startsWith: `${readableUrlHandle}-`
                }
              }
            ]
          }
        : {
            urlHandle: {
              startsWith: "restaurant-"
            }
          }
    });
    const restaurant = await this.prisma.restaurant.create({
      data: {
        createdByKind: "USER",
        displayName: input.restaurantName,
        id: restaurantId,
        locations: {
          create: {
            address: input.firstLocation.address,
            createdByKind: "USER",
            displayName: input.firstLocation.name,
            googleMapsUrl: input.firstLocation.googleMapsUrl,
            kind: input.firstLocation.kind,
            serviceArea:
              input.firstLocation.kind === "FOOD_TRUCK" ? input.firstLocation.address : undefined,
            submittedByTasteAppUserId: submitter.id,
            verificationState: "unverified",
            websiteUrl: input.firstLocation.websiteUrl
          }
        },
        submissionFingerprint,
        submissionFingerprintBucket,
        submittedByTasteAppUserId: submitter.id,
        urlHandle: nextRestaurantUrlHandle(
          input.restaurantName,
          existingRestaurants.map((existingRestaurant) => existingRestaurant.urlHandle),
          restaurantId
        ),
        verificationState: "unverified"
      },
      select: {
        id: true
      }
    });

    return {
      submissionId: restaurant.id
    };
  }

  private async findSubmissionByFingerprint(
    submitter: Submitter,
    submissionFingerprint: string,
    submissionFingerprintBucket: string
  ): Promise<{ submissionId: string } | null> {
    const restaurant = await this.prisma.restaurant.findUnique({
      select: {
        id: true
      },
      where: {
        submittedByTasteAppUserId_submissionFingerprint_submissionFingerprintBucket: {
          submissionFingerprint,
          submissionFingerprintBucket,
          submittedByTasteAppUserId: submitter.id
        }
      }
    });

    return restaurant ? { submissionId: restaurant.id } : null;
  }

  async listPublicRestaurants(
    origin?: SearchLocationPoint | null
  ): Promise<PublicCatalogRestaurant[]> {
    const restaurants = await this.prisma.restaurant.findMany({
      orderBy: {
        displayName: "asc"
      },
      select: {
        displayName: true,
        id: true,
        locations: {
          orderBy: {
            createdAt: "asc"
          },
          select: {
            id: true,
            verificationState: true,
            displayName: true,
            latitude: true,
            longitude: true
          },

          where: {
            verificationState: "verified"
          }
        },
        urlHandle: true
      },
      where: {
        locations: {
          some: {
            verificationState: "verified"
          }
        },
        verificationState: "verified"
      }
    });

    return restaurants.flatMap((restaurant) => {
      const chainCandidate = isChainCandidate(restaurant.locations);
      let location = restaurant.locations[0];
      if (origin && chainCandidate) {
        let closest = Infinity;
        for (const site of restaurant.locations) {
          if (site.latitude === null || site.longitude === null) continue;
          const miles = exactMiles(origin, { latitude: site.latitude, longitude: site.longitude });
          if (miles < closest) {
            closest = miles;
            location = site;
          }
        }
      }

      if (!location) {
        return [];
      }

      return [
        {
          chainCandidate,
          id: restaurant.id,
          location: {
            latitude: location.latitude,
            longitude: location.longitude,
            name: location.displayName
          },
          name: restaurant.displayName,
          urlHandle: restaurant.urlHandle
        }
      ];
    });
  }
}

function isUniqueUrlHandleError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002" &&
    Array.isArray(error.meta?.target) &&
    error.meta.target.includes("urlHandle")
  );
}

function isUniqueSubmissionFingerprintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002" &&
    Array.isArray(error.meta?.target) &&
    error.meta.target.includes("submittedByTasteAppUserId") &&
    error.meta.target.includes("submissionFingerprint") &&
    error.meta.target.includes("submissionFingerprintBucket")
  );
}

export const prismaCatalogSubmissionRepository = new PrismaCatalogSubmissionRepository(apiPrisma);
