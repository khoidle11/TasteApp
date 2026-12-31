"use server";
import { auth } from "@clerk/nextjs/server";
import {
  dishReviewClient,
  type DishReviewTarget,
  type CreateDishReviewInput,
  type UpdateDishReviewInput
} from "@tasteapp/contracts";

class SubmissionConflict extends Error {}

function reviews() {
  return dishReviewClient(async (path, method, body) => {
    const session = await auth();
    const token = await session.getToken();
    if (!token) throw new Error("Sign in before reviewing.");
    const response = await fetch(
      `${process.env.TASTEAPP_API_URL ?? "http://127.0.0.1:4000"}${path}`,
      {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000)
      }
    );
    if (response.status === 409) throw new SubmissionConflict();
    if (!response.ok) throw new Error("Review request failed.");
    return response.json() as Promise<unknown>;
  });
}
export async function resolveReviewTarget(target: DishReviewTarget) {
  return reviews().target(target);
}
export async function submitReview(input: CreateDishReviewInput) {
  try {
    return await reviews().create(input);
  } catch (error) {
    if (error instanceof SubmissionConflict) return null;
    throw error;
  }
}
export async function listMyReviews() {
  return reviews().mine();
}
export async function correctReview(id: string, input: UpdateDishReviewInput) {
  return reviews().update(id, input);
}
export async function removeReview(id: string) {
  return reviews().remove(id);
}
