export type Signals = {
  taste: number;
  value: number;
  portion: number;
  temperature: number;
  ingredientQuality: number;
};

export function evaluateFoodQuality(
  reviews: Signals[],
  weights: "equal" | "taste",
  prior: { baseline: number; strength: number }
) {
  const count = reviews.length;
  if (!count) return { raw: null, bayesian: null, count };
  // Signals are integers; accumulate integer weight units before division so the
  // same evidence produces the same score regardless of review order.
  const units = reviews.reduce(
    (sum, review) =>
      sum +
      (weights === "equal"
        ? 4 *
          (review.taste +
            review.value +
            review.portion +
            review.temperature +
            review.ingredientQuality)
        : 8 * review.taste +
          3 * (review.value + review.portion + review.temperature + review.ingredientQuality)),
    0
  );
  const raw = units / (20 * count);
  // Divide once so identical rational scores reach the count tie-break.
  const weightedUnits = units + 20 * prior.baseline * prior.strength;
  return {
    raw,
    bayesian: Number.isFinite(weightedUnits)
      ? weightedUnits / (20 * (count + prior.strength))
      : raw + (prior.baseline - raw) * (prior.strength / (count + prior.strength)),
    count
  };
}

// This is an evaluation seam; callers supply already-selected eligible reviews.
export function foodQualityAverage(reviews: Signals[]) {
  const { raw, count } = evaluateFoodQuality(reviews, "taste", { baseline: 0, strength: 0 });
  return { average: raw, count };
}

export function rankCandidates<
  T extends { restaurantDishId: string; locationId: string; reviews: Signals[] }
>(
  entries: T[],
  weights: "equal" | "taste",
  prior: { baseline: number; strength: number },
  method: "raw" | "bayesian"
) {
  const results = entries.map((entry) => ({
    ...entry,
    ...evaluateFoodQuality(entry.reviews, weights, prior)
  }));
  results.sort((a, b) => {
    const x = a[method],
      y = b[method];
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return (
      y - x ||
      b.count - a.count ||
      a.restaurantDishId.localeCompare(b.restaurantDishId) ||
      a.locationId.localeCompare(b.locationId)
    );
  });
  return results.map((entry, index) => ({
    ...entry,
    rank: entry[method] === null ? null : index + 1
  }));
}

// The initial policy can be tuned after representative evidence is evaluated.
export const initialPrior = { baseline: 3.5, strength: 3 };
export function scoreFoodQuality(reviews: Signals[], prior = initialPrior) {
  if (
    !Number.isFinite(prior.baseline) ||
    prior.baseline < 1 ||
    prior.baseline > 5 ||
    !Number.isFinite(prior.strength) ||
    prior.strength < 0
  )
    throw new RangeError("Invalid Food Quality ranking parameters");
  const { raw, bayesian, count } = evaluateFoodQuality(reviews, "taste", prior);
  return { average: raw, count, rankingScore: bayesian };
}
