import { createHash } from "node:crypto";
import {
  CreateDishReviewInputSchema,
  DishReviewTargetSchema,
  UpdateDishReviewInputSchema,
  DishReviewSchema,
  type UpdateDishReviewInput,
  type CreateDishReviewInput,
  type DishReviewDto,
  type DishReviewTarget,
  type DishReviewTargetDetails
} from "@tasteapp/contracts";

export type ContributingReviewEvidence = { contributorId: string; review: DishReviewDto };

export type DishReviewRepository = {
  getTarget(target: DishReviewTarget, userId: string): Promise<DishReviewTargetDetails | null>;
  // Eligible evidence is ordered by creation time descending, then stable review ID descending.
  listEligibleEvidence(target: DishReviewTarget): Promise<ContributingReviewEvidence[]>;
  update(id: string, input: UpdateDishReviewInput, userId: string): Promise<DishReviewDto | null>;
  delete(id: string, userId: string): Promise<boolean>;
  listOwn(userId: string): Promise<DishReviewDto[]>;
  create(input: CreateDishReviewInput, userId: string): Promise<DishReviewDto | null>;
  listPublic(target: DishReviewTarget): Promise<DishReviewDto[]>;
};

export class DishReviewConflictError extends Error {}

export function reviewSubmissionFingerprint(
  input: Omit<CreateDishReviewInput, "note" | "submissionId"> & { note?: string | null }
) {
  const payload = [
    input.restaurantDishId.toLowerCase(),
    input.locationId.toLowerCase(),
    input.taste,
    input.value,
    input.portion,
    input.temperature,
    input.ingredientQuality,
    input.note ?? null
  ];
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export class DishReviewValidationError extends Error {}
export class DishReviewNotFoundError extends Error {}

export async function createDishReview(
  input: unknown,
  userId: string,
  repository: DishReviewRepository
): Promise<DishReviewDto> {
  const parsed = CreateDishReviewInputSchema.safeParse(input);
  if (!parsed.success)
    throw new DishReviewValidationError(
      "Provide a valid Location and all five Food Quality Signals from 1 to 5."
    );
  const review = await repository.create(parsed.data, userId);
  if (!review) throw new DishReviewNotFoundError("Review target unavailable.");
  return review;
}

export function listPublicDishReviews(
  input: unknown,
  repository: DishReviewRepository
): Promise<DishReviewDto[]> {
  const parsed = DishReviewTargetSchema.safeParse(input);
  if (!parsed.success) throw new DishReviewValidationError("Review target is invalid.");
  return repository.listPublic(parsed.data);
}

export async function updateDishReview(
  id: string,
  input: unknown,
  userId: string,
  repository: DishReviewRepository
): Promise<DishReviewDto> {
  const parsed = UpdateDishReviewInputSchema.safeParse(input);
  if (!parsed.success || !DishReviewSchema.shape.id.safeParse(id).success)
    throw new DishReviewValidationError("Review correction is invalid.");
  const review = await repository.update(id, parsed.data, userId);
  if (!review) throw new DishReviewNotFoundError("Review unavailable.");
  return review;
}

export async function deleteDishReview(
  id: string,
  userId: string,
  repository: DishReviewRepository
): Promise<void> {
  if (!DishReviewSchema.shape.id.safeParse(id).success)
    throw new DishReviewValidationError("Review identifier is invalid.");
  if (!(await repository.delete(id, userId)))
    throw new DishReviewNotFoundError("Review unavailable.");
}

export async function listContributingDishReviews(
  target: DishReviewTarget,
  repository: DishReviewRepository
): Promise<DishReviewDto[]> {
  const evidence = await repository.listEligibleEvidence(target);
  return latestContributions(evidence);
}

export function latestContributions<T>(evidence: { contributorId: string; review: T }[]): T[] {
  const seen = new Set<string>();
  const reviews: T[] = [];
  for (const entry of evidence) {
    if (seen.has(entry.contributorId)) continue;
    seen.add(entry.contributorId);
    reviews.push(entry.review);
  }
  return reviews;
}

export async function getDishReviewTarget(
  input: unknown,
  userId: string,
  repository: DishReviewRepository
): Promise<DishReviewTargetDetails> {
  const parsed = DishReviewTargetSchema.safeParse(input);
  if (!parsed.success) throw new DishReviewValidationError("Review target is invalid.");
  const details = await repository.getTarget(parsed.data, userId);
  if (!details) throw new DishReviewNotFoundError("Review target unavailable.");
  return details;
}
