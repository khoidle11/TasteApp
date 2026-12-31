type Signals = {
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
  const raw =
    reviews.reduce(
      (sum, review) =>
        sum +
        (weights === "equal"
          ? (review.taste +
              review.value +
              review.portion +
              review.temperature +
              review.ingredientQuality) /
            5
          : review.taste * 0.4 +
            (review.value + review.portion + review.temperature + review.ingredientQuality) * 0.15),
      0
    ) / count;
  return {
    raw,
    bayesian: (count * raw + prior.baseline * prior.strength) / (count + prior.strength),
    count
  };
}

export function rankCandidates(
  entries: { restaurantDishId: string; locationId: string; reviews: Signals[] }[],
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
