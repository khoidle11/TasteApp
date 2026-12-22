import type { PrismaClient } from "@prisma/client";
import type { DirectoryProposalInput, DirectoryProposalResponse } from "@tasteapp/contracts";
import type { DirectoryProposalRepository } from "./directory-contribution.js";
import { apiPrisma } from "./prisma-client.js";

export class PrismaDirectoryProposalRepository implements DirectoryProposalRepository {
  constructor(private readonly prisma: PrismaClient) {}
  create(input: DirectoryProposalInput, userId: string): Promise<DirectoryProposalResponse | null> {
    return this.prisma.$transaction(async (transaction) => {
      const visibility = {
        OR: [
          { verificationState: "verified" as const },
          { verificationState: "unverified" as const, submittedByTasteAppUserId: userId }
        ]
      };
      const restaurant = await transaction.restaurant.findFirst({
        where: { id: input.restaurantId, ...visibility },
        select: { id: true }
      });
      if (!restaurant) return null;
      if (input.kind === "restaurant-correction") {
        const location = await transaction.location.findFirst({
          where: { id: input.locationId, restaurantId: restaurant.id, ...visibility },
          select: { id: true }
        });
        if (!location) return null;
      }
      if (input.kind === "menu-correction") {
        const item = await transaction.menuItem.findFirst({
          where: {
            id: input.menuItemId,
            restaurantId: restaurant.id,
            ...visibility,
            restaurantDish: { canonicalDish: visibility }
          },
          select: { restaurantDish: { select: { id: true } } }
        });
        if (!item?.restaurantDish) return null;
        if (input.location) {
          const association = await transaction.restaurantDishLocation.findFirst({
            where: {
              restaurantDishId: item.restaurantDish.id,
              locationId: input.location.locationId,
              OR: [
                { verificationState: "verified" },
                { proposals: { some: { contributorId: userId } } }
              ],
              location: { restaurantId: restaurant.id, ...visibility }
            },
            select: { locationId: true }
          });
          if (!association) return null;
        }
      }
      const proposal = await transaction.catalogDirectoryProposal.create({
        data: {
          restaurantId: restaurant.id,
          contributorId: userId,
          kind: input.kind,
          payload: input
        },
        select: { id: true }
      });
      return { proposalId: proposal.id, verificationState: "unverified" };
    });
  }
}
export const prismaDirectoryProposalRepository = new PrismaDirectoryProposalRepository(apiPrisma);
