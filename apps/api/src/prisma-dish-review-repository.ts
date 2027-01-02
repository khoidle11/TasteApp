import { beforeReviewChange, publicAssociation } from "./prisma-emerging-ranking-repository.js";
import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  CreateDishReviewInput,
  DishReviewDto,
  DishReviewTarget,
  DishReviewTargetDetails,
  UpdateDishReviewInput
} from "@tasteapp/contracts";
import { apiPrisma } from "./prisma-client.js";
import {
  DishReviewConflictError,
  reviewSubmissionFingerprint,
  type DishReviewRepository,
  type ContributingReviewEvidence
} from "./dish-review.js";

const reviewInclude = {
  contributor: { include: { tasteAppUser: { select: { displayName: true } } } }
} satisfies Prisma.DishReviewInclude;
type ReviewRecord = Prisma.DishReviewGetPayload<{ include: typeof reviewInclude }>;

function visibleCatalog(userId: string) {
  return {
    OR: [
      { verificationState: "verified" as const },
      { verificationState: "unverified" as const, submittedByTasteAppUserId: userId }
    ]
  };
}

function accessibleAssociation(
  target: { restaurantDishId: string; locationId?: string },
  userId: string
): Prisma.RestaurantDishLocationWhereInput {
  const visible = visibleCatalog(userId);
  return {
    ...target,
    OR: [{ verificationState: "verified" }, { proposals: { some: { contributorId: userId } } }],
    restaurantDish: { menuItem: { ...visible, restaurant: visible }, canonicalDish: visible },
    location: visible
  };
}

export function toDishReviewDto(review: ReviewRecord): DishReviewDto {
  return {
    id: review.id,
    restaurantDishId: review.restaurantDishId,
    locationId: review.locationId,
    taste: review.taste,
    value: review.value,
    portion: review.portion,
    temperature: review.temperature,
    ingredientQuality: review.ingredientQuality,
    note: review.note,
    authorName: review.contributor.tasteAppUser?.displayName ?? null,
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString()
  };
}

export class PrismaDishReviewRepository implements DishReviewRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getTarget(
    target: DishReviewTarget,
    userId: string
  ): Promise<DishReviewTargetDetails | null> {
    const association = await this.prisma.restaurantDishLocation.findFirst({
      where: accessibleAssociation(target, userId),
      select: {
        location: { select: { displayName: true } },
        restaurantDish: {
          select: {
            menuItem: { select: { name: true, restaurant: { select: { displayName: true } } } },
            locations: {
              where: accessibleAssociation({ restaurantDishId: target.restaurantDishId }, userId),
              select: { location: { select: { id: true, displayName: true } } },
              orderBy: { location: { displayName: "asc" } }
            }
          }
        }
      }
    });
    if (!association) return null;
    const item = association.restaurantDish.menuItem;
    return {
      ...target,
      name: item.name,
      restaurant: item.restaurant.displayName,
      location: association.location.displayName,
      locations: association.restaurantDish.locations.map(({ location }) => ({
        id: location.id,
        name: location.displayName
      }))
    };
  }

  create(input: CreateDishReviewInput, userId: string): Promise<DishReviewDto | null> {
    return this.prisma.$transaction(async (transaction) => {
      const target = { restaurantDishId: input.restaurantDishId, locationId: input.locationId };
      const association = await transaction.restaurantDishLocation.findFirst({
        where: accessibleAssociation(target, userId),
        select: { locationId: true }
      });
      if (!association) return null;
      const settle = await beforeReviewChange(transaction, input.restaurantDishId);
      await transaction.reviewContributor.createMany({
        data: [{ tasteAppUserId: userId }],
        skipDuplicates: true
      });
      const contributor = await transaction.reviewContributor.findUniqueOrThrow({
        where: { tasteAppUserId: userId }
      });
      const submissionFingerprint = reviewSubmissionFingerprint(input);
      await transaction.dishReview.createMany({
        data: [{ ...input, submissionFingerprint, contributorId: contributor.id }],
        skipDuplicates: true
      });
      const review = await transaction.dishReview.findUniqueOrThrow({
        where: {
          contributorId_submissionId: {
            contributorId: contributor.id,
            submissionId: input.submissionId
          }
        },
        include: reviewInclude
      });
      // Older rows predate the immutable fingerprint. Their current values are the only available evidence.
      const original = review.submissionFingerprint ?? reviewSubmissionFingerprint(review);
      if (original !== submissionFingerprint)
        throw new DishReviewConflictError(
          "This submission ID was already used for a different review."
        );
      await settle();
      return toDishReviewDto(review);
    });
  }

  update(id: string, input: UpdateDishReviewInput, userId: string): Promise<DishReviewDto | null> {
    return this.prisma.$transaction(async (transaction) => {
      const owner = { id, contributor: { tasteAppUserId: userId } };
      const review = await transaction.dishReview.findFirst({
        where: owner,
        select: { restaurantDishId: true }
      });
      if (!review) return null;
      if (input.locationId) {
        const association = await transaction.restaurantDishLocation.findFirst({
          where: accessibleAssociation(
            { restaurantDishId: review.restaurantDishId, locationId: input.locationId },
            userId
          ),
          select: { locationId: true }
        });
        if (!association) return null;
      }
      const settle = await beforeReviewChange(transaction, review.restaurantDishId);
      const updated = await transaction.dishReview.updateMany({ where: owner, data: input });
      if (updated.count === 0) return null;
      await settle();
      return toDishReviewDto(
        await transaction.dishReview.findUniqueOrThrow({ where: { id }, include: reviewInclude })
      );
    });
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const where = { id, contributor: { tasteAppUserId: userId } };
      const review = await transaction.dishReview.findFirst({
        where,
        select: { restaurantDishId: true }
      });
      if (!review) return false;
      const settle = await beforeReviewChange(transaction, review.restaurantDishId);
      const removed = await transaction.dishReview.deleteMany({ where });
      await settle();
      return removed.count === 1;
    });
  }

  async listOwn(userId: string): Promise<DishReviewDto[]> {
    const reviews = await this.prisma.dishReview.findMany({
      where: { contributor: { tasteAppUserId: userId } },
      include: reviewInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }]
    });
    return reviews.map(toDishReviewDto);
  }

  private eligibleReviews(target: DishReviewTarget): Promise<ReviewRecord[]> {
    return this.prisma.dishReview.findMany({
      where: { ...target, rankingEligible: true, association: publicAssociation },
      include: reviewInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }]
    });
  }

  async listPublic(target: DishReviewTarget): Promise<DishReviewDto[]> {
    return (await this.eligibleReviews(target)).map(toDishReviewDto);
  }

  async listEligibleEvidence(target: DishReviewTarget): Promise<ContributingReviewEvidence[]> {
    return (await this.eligibleReviews(target)).map((review) => ({
      contributorId: review.contributorId,
      review: toDishReviewDto(review)
    }));
  }
}

export const prismaDishReviewRepository = new PrismaDishReviewRepository(apiPrisma);
