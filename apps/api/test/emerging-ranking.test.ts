import { expect, it } from "vitest";
import { confidenceThreshold, advanceConfidence } from "../src/emerging-ranking.js";

it("sets one threshold across reviewed entries of the dish, excluding empty entries", () => {
  expect(confidenceThreshold([])).toBe(3);
  expect(confidenceThreshold([1, 2, 3])).toBe(3);
  expect(confidenceThreshold([3, 10, 0, 0])).toBe(4);
  expect(confidenceThreshold([1, 2, 57])).toBe(10);
  expect(confidenceThreshold([1, 2, 57], { minimum: 2, fraction: 0.25 })).toBe(5);
});

const day = (n: number) => new Date(Date.UTC(2027, 0, 1 + n));
const newListing = { startedAt: day(0), count: 0, ageChecked: false, established: false };

it("graduates once at the age gate, including existing listings at rollout", () => {
  const popular = advanceConfidence(newListing, 100, 50, day(1));
  expect(popular.established).toBe(false);
  expect(advanceConfidence(popular, 100, 50, day(7)).established).toBe(true);
  expect(advanceConfidence(newListing, 3, 3, day(8)).established).toBe(true);
  expect(advanceConfidence(popular, 100, 50, day(2), 2).established).toBe(true);
});

it("requires new contributors after the age gate and retains graduation on nonzero decreases", () => {
  const sparse = advanceConfidence(newListing, 3, 4, day(7));
  expect(sparse.established).toBe(false);
  const repeat = advanceConfidence(sparse, 3, 3, day(8));
  expect(repeat.established).toBe(false);
  const established = advanceConfidence(repeat, 4, 4, day(9));
  expect(established.established).toBe(true);
  expect(advanceConfidence(established, 1, 50, day(10)).established).toBe(true);
});

it("starts the next period at the first new review only after losing all evidence", () => {
  const established = advanceConfidence(newListing, 3, 3, day(8));
  const reset = advanceConfidence(established, 0, 3, day(9));
  expect(reset.established).toBe(false);
  const stillEmpty = advanceConfidence(reset, 0, 3, day(20));
  const next = advanceConfidence(stillEmpty, 3, 3, day(30));
  expect(next.established).toBe(false);
  expect(advanceConfidence(next, 3, 3, day(37)).established).toBe(true);
  const neverReviewed = advanceConfidence(newListing, 0, 3, day(2));
  expect(advanceConfidence(neverReviewed, 3, 3, day(7)).established).toBe(true);
});
