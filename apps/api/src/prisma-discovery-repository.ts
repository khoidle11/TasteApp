import { apiPrisma } from "./prisma-client.js";
import { rankedAssociations, settleConfidence } from "./prisma-emerging-ranking-repository.js";
import { latestContributions } from "./dish-review.js";
import type { DiscoveryRepository } from "./discovery.js";

export const prismaDiscoveryRepository: DiscoveryRepository = {
  async entries(canonicalDishId) {
    const rows = await apiPrisma.$transaction(async (tx) => {
      await settleConfidence(tx, canonicalDishId);
      return tx.restaurantDishLocation.findMany({
        where: rankedAssociations(canonicalDishId),
        orderBy: [{ restaurantDishId: "asc" }, { locationId: "asc" }],
        select: {
          restaurantDishId: true,
          locationId: true,
          confidence: { select: { established: true } },
          location: { select: { displayName: true, latitude: true, longitude: true } },
          restaurantDish: {
            select: {
              menuItem: {
                select: {
                  name: true,
                  restaurant: {
                    select: {
                      displayName: true,
                      locations: {
                        where: { verificationState: "verified" },
                        select: {
                          id: true,
                          verificationState: true,
                          latitude: true,
                          longitude: true
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          reviews: {
            where: { rankingEligible: true },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: {
              contributorId: true,
              taste: true,
              value: true,
              portion: true,
              temperature: true,
              ingredientQuality: true
            }
          }
        }
      });
    });
    return rows.map(
      ({ restaurantDishId, locationId, location, restaurantDish, reviews, confidence }) => ({
        established: confidence?.established ?? false,
        restaurantDishId,
        locationId,
        location: location.displayName,
        name: restaurantDish.menuItem.name,
        sites: restaurantDish.menuItem.restaurant.locations,
        restaurant: restaurantDish.menuItem.restaurant.displayName,
        point:
          location.latitude === null || location.longitude === null
            ? null
            : { latitude: location.latitude, longitude: location.longitude },
        reviews: latestContributions(
          reviews.map(({ contributorId, ...review }) => ({ contributorId, review }))
        )
      })
    );
  }
};
