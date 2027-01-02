import type { Prisma } from "@prisma/client";
import { advanceConfidence, confidenceThreshold } from "./emerging-ranking.js";

export const publicAssociation = {
  verificationState: "verified",
  restaurantDish: {
    menuItem: { verificationState: "verified", restaurant: { verificationState: "verified" } },
    canonicalDish: { verificationState: "verified" }
  },
  location: { verificationState: "verified" }
} satisfies Prisma.RestaurantDishLocationWhereInput;

export function rankedAssociations(canonicalDishId: string) {
  return {
    ...publicAssociation,
    active: true,
    restaurantDish: { ...publicAssociation.restaurantDish, canonicalDishId }
  };
}

// The threshold spans all Locations of one Canonical Dish. All review mutations
// and reads for that dish use the same transaction lock, never a global lock.
export async function settleConfidence(tx: Prisma.TransactionClient, canonicalDishId: string) {
  await tx.$queryRaw`SELECT id FROM canonical_dishes WHERE id = ${canonicalDishId}::uuid FOR UPDATE`;
  // Resolve overdue milestones against the evidence *before* a change.
  const now = new Date();
  const settle = () => synchronize(tx, canonicalDishId, now);
  await settle();
  return settle;
}

export async function beforeReviewChange(tx: Prisma.TransactionClient, restaurantDishId: string) {
  const { canonicalDishId } = await tx.restaurantDish.findUniqueOrThrow({
    where: { id: restaurantDishId },
    select: { canonicalDishId: true }
  });
  return settleConfidence(tx, canonicalDishId);
}

async function synchronize(tx: Prisma.TransactionClient, canonicalDishId: string, now: Date) {
  const updated = { select: { updatedAt: true } };
  const entries = await tx.restaurantDishLocation.findMany({
    where: rankedAssociations(canonicalDishId),
    select: {
      restaurantDishId: true,
      locationId: true,
      updatedAt: true,
      location: updated,
      restaurantDish: {
        select: {
          canonicalDish: updated,
          menuItem: { select: { updatedAt: true, restaurant: updated } }
        }
      },
      confidence: true,
      reviews: { where: { rankingEligible: true }, select: { contributorId: true } }
    }
  });
  const counted = entries.map((entry) => ({
    entry,
    count: new Set(entry.reviews.map((r) => r.contributorId)).size
  }));
  const threshold = confidenceThreshold(counted.map((row) => row.count));
  const initial: Prisma.RankingConfidenceCreateManyInput[] = [];
  for (const { entry, count } of counted) {
    const { restaurantDishId, locationId, confidence, restaurantDish } = entry;
    // Legacy records lack a publication history. Bound initialization by the
    // last update of each required catalog record, then freeze that start.
    const firstListing = new Date(
      Math.max(
        ...[
          entry,
          entry.location,
          restaurantDish.canonicalDish,
          restaurantDish.menuItem,
          restaurantDish.menuItem.restaurant
        ].map((row) => row.updatedAt.getTime())
      )
    );
    const previous = confidence ?? {
      startedAt: firstListing,
      count: 0,
      ageChecked: false,
      established: false
    };
    const next = advanceConfidence(previous, count, threshold, now);
    if (!confidence) {
      initial.push({ restaurantDishId, locationId, ...next });
    } else if (
      confidence.count !== count ||
      confidence.ageChecked !== next.ageChecked ||
      confidence.established !== next.established
    ) {
      await tx.rankingConfidence.update({
        where: { restaurantDishId_locationId: { restaurantDishId, locationId } },
        data: next
      });
    }
  }
  if (initial.length) await tx.rankingConfidence.createMany({ data: initial });
}
