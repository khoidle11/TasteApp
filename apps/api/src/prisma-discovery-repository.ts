import { apiPrisma } from "./prisma-client.js";
import { publicAssociation } from "./prisma-dish-review-repository.js";
import { latestContributions } from "./dish-review.js";
import type { DiscoveryRepository } from "./discovery.js";

export const prismaDiscoveryRepository: DiscoveryRepository = {
  async entries(canonicalDishId) {
    const rows = await apiPrisma.restaurantDishLocation.findMany({
      where: {
        ...publicAssociation,
        active: true,
        restaurantDish: { ...publicAssociation.restaurantDish, canonicalDishId }
      },
      orderBy: [{ restaurantDishId: "asc" }, { locationId: "asc" }],
      select: {
        restaurantDishId: true,
        locationId: true,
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
                      select: { id: true, verificationState: true, latitude: true, longitude: true }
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
    return rows.map(({ restaurantDishId, locationId, location, restaurantDish, reviews }) => ({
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
    }));
  }
};
