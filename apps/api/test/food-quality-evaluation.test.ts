import { describe, expect, it } from "vitest";
import {
  evaluateFoodQuality,
  rankCandidates,
  foodQualityAverage,
  scoreFoodQuality
} from "../src/food-quality-evaluation.js";

describe("Food Quality candidate evaluation", () => {
  it("compares a perfect review against the illustrative prior", () => {
    expect(
      evaluateFoodQuality(
        [{ taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 }],
        "equal",
        { baseline: 3.5, strength: 3 }
      )
    ).toEqual({ raw: 5, bayesian: 3.875, count: 1 });
  });
  it("compares weighting choices for an uneven review", () => {
    const review = { taste: 5, value: 1, portion: 1, temperature: 1, ingredientQuality: 1 };
    expect(evaluateFoodQuality([review], "equal", { baseline: 3.5, strength: 3 }).raw).toBeCloseTo(
      1.8
    );
    expect(evaluateFoodQuality([review], "taste", { baseline: 3.5, strength: 3 }).raw).toBeCloseTo(
      2.6
    );
  });
  it("leaves an entry with no evidence unscored", () => {
    expect(evaluateFoodQuality([], "equal", { baseline: 3.5, strength: 3 })).toEqual({
      raw: null,
      bayesian: null,
      count: 0
    });
  });
  it("shows how evidence volume changes confidence weighting", () => {
    const perfect = { taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 };
    expect(
      evaluateFoodQuality([perfect, perfect, perfect], "equal", { baseline: 3.5, strength: 3 })
        .bayesian
    ).toBe(4.25);
  });
  it("breaks an exact adjusted score tie by count across different sample sizes", () => {
    const perfect = { taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 };
    const good = { taste: 4, value: 4, portion: 4, temperature: 4, ingredientQuality: 4 };
    const entries = [
      {
        restaurantDishId: "a",
        locationId: "1",
        reviews: [perfect, perfect, perfect, good, good, good]
      },
      {
        restaurantDishId: "b",
        locationId: "1",
        reviews: [perfect, perfect, perfect, perfect, ...Array.from({ length: 8 }, () => good)]
      }
    ];
    const result = rankCandidates(entries, "taste", { baseline: 3.5, strength: 3 }, "bayesian");
    expect(result.map((entry) => entry.bayesian)).toEqual([25 / 6, 25 / 6]);
    expect(result.map((entry) => entry.count)).toEqual([12, 6]);
  });
  it("orders full precision scores before counts and stable pair IDs, leaving empty entries unranked", () => {
    const signal = (v: number) => ({
      taste: v,
      value: v,
      portion: v,
      temperature: v,
      ingredientQuality: v
    });
    const result = rankCandidates(
      [
        { restaurantDishId: "b", locationId: "1", reviews: [signal(4)] },
        { restaurantDishId: "a", locationId: "1", reviews: [signal(4)] },
        { restaurantDishId: "c", locationId: "1", reviews: [] },
        { restaurantDishId: "d", locationId: "1", reviews: [signal(4.01)] }
      ],
      "equal",
      { baseline: 3.5, strength: 3 },
      "raw"
    );
    expect(result.map((x) => [x.restaurantDishId, x.rank])).toEqual([
      ["d", 1],
      ["a", 2],
      ["b", 3],
      ["c", null]
    ]);
  });
  it("ranks a sufficiently exceptional emerging entry above established evidence", () => {
    const perfect = { taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 };
    const good = { taste: 4, value: 4, portion: 4, temperature: 4, ingredientQuality: 4 };
    const results = rankCandidates(
      [
        { restaurantDishId: "new", locationId: "1", reviews: [perfect, perfect, perfect] },
        {
          restaurantDishId: "established",
          locationId: "1",
          reviews: Array.from({ length: 20 }, () => good)
        }
      ],
      "equal",
      { baseline: 3.5, strength: 3 },
      "bayesian"
    );
    expect(results.map((x) => x.restaurantDishId)).toEqual(["new", "established"]);
  });
  it("shows stronger and lower priors dampen sparse perfect evidence", () => {
    const perfect = { taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 };
    const score = (baseline: number, strength: number) =>
      evaluateFoodQuality([perfect], "equal", { baseline, strength }).bayesian ?? 0;
    expect(score(3.5, 1)).toBeGreaterThan(score(3.5, 3));
    expect(score(3.5, 3)).toBeGreaterThan(score(3, 3));
  });
  it("keeps separate Location evidence independent when the comparison set changes", () => {
    const good = { taste: 4, value: 4, portion: 4, temperature: 4, ingredientQuality: 4 };
    const bad = { taste: 1, value: 1, portion: 1, temperature: 1, ingredientQuality: 1 };
    const downtown = { restaurantDishId: "dish", locationId: "downtown", reviews: [good] };
    const airport = { restaurantDishId: "dish", locationId: "airport", reviews: [bad] };
    const prior = { baseline: 3.5, strength: 3 };
    const together = rankCandidates([downtown, airport], "equal", prior, "bayesian");
    const alone = rankCandidates([downtown], "equal", prior, "bayesian");
    expect(together[0]?.bayesian).toBe(alone[0]?.bayesian);
    expect(together[1]?.bayesian).toBeLessThan(together[0]?.bayesian ?? 0);
  });
  it("reflects the removal of an extreme review in the next evaluation", () => {
    const good = { taste: 4, value: 4, portion: 4, temperature: 4, ingredientQuality: 4 };
    const extreme = { taste: 1, value: 1, portion: 1, temperature: 1, ingredientQuality: 1 };
    const prior = { baseline: 3.5, strength: 3 };
    expect(
      evaluateFoodQuality([...Array.from({ length: 20 }, () => good), extreme], "equal", prior).raw
    ).toBeCloseTo(3.857142857);
    expect(
      evaluateFoodQuality(
        Array.from({ length: 20 }, () => good),
        "equal",
        prior
      ).raw
    ).toBe(4);
  });
});

it("compares all four candidates on identical named entries", () => {
  const uniform = (n: number) => ({
    taste: n,
    value: n,
    portion: n,
    temperature: n,
    ingredientQuality: n
  });
  const entries = [
    { restaurantDishId: "one-perfect", locationId: "1", reviews: [uniform(5)] },
    {
      restaurantDishId: "three-perfect",
      locationId: "1",
      reviews: Array.from({ length: 3 }, () => uniform(5))
    },
    {
      restaurantDishId: "twenty-good",
      locationId: "1",
      reviews: [
        ...Array.from({ length: 4 }, () => uniform(5)),
        ...Array.from({ length: 16 }, () => uniform(4))
      ]
    },
    { restaurantDishId: "taste-only", locationId: "1", reviews: [{ ...uniform(1), taste: 5 }] },
    {
      restaurantDishId: "outlier",
      locationId: "1",
      reviews: [...Array.from({ length: 20 }, () => uniform(4)), uniform(1)]
    },
    { restaurantDishId: "unreviewed", locationId: "1", reviews: [] }
  ];
  const prior = { baseline: 3.5, strength: 3 };
  const comparison = (["equal", "taste"] as const).flatMap((weights) =>
    (["raw", "bayesian"] as const).map((method) =>
      rankCandidates(entries, weights, prior, method).map((x) => [
        x.restaurantDishId,
        x[method] === null ? null : Number(x[method].toFixed(3)),
        x.rank
      ])
    )
  );
  expect(comparison).toEqual([
    [
      ["three-perfect", 5, 1],
      ["one-perfect", 5, 2],
      ["twenty-good", 4.2, 3],
      ["outlier", 3.857, 4],
      ["taste-only", 1.8, 5],
      ["unreviewed", null, null]
    ],
    [
      ["three-perfect", 4.25, 1],
      ["twenty-good", 4.109, 2],
      ["one-perfect", 3.875, 3],
      ["outlier", 3.813, 4],
      ["taste-only", 3.075, 5],
      ["unreviewed", null, null]
    ],
    [
      ["three-perfect", 5, 1],
      ["one-perfect", 5, 2],
      ["twenty-good", 4.2, 3],
      ["outlier", 3.857, 4],
      ["taste-only", 2.6, 5],
      ["unreviewed", null, null]
    ],
    [
      ["three-perfect", 4.25, 1],
      ["twenty-good", 4.109, 2],
      ["one-perfect", 3.875, 3],
      ["outlier", 3.813, 4],
      ["taste-only", 3.275, 5],
      ["unreviewed", null, null]
    ]
  ]);
});

it("uses stable identifiers when the same evidence arrives in a different order", () => {
  const high = { taste: 5, value: 4, portion: 4, temperature: 4, ingredientQuality: 4 };
  const low = { taste: 3, value: 4, portion: 4, temperature: 4, ingredientQuality: 4 };
  const reviews = [high, high, low, low, low, low, low];
  const entries = [
    { restaurantDishId: "b", locationId: "1", reviews },
    { restaurantDishId: "a", locationId: "1", reviews: [...reviews].reverse() }
  ];
  expect(
    rankCandidates(entries, "equal", { baseline: 3.5, strength: 3 }, "raw").map(
      (x) => x.restaurantDishId
    )
  ).toEqual(["a", "b"]);
});

it("returns the unadjusted taste-weighted average and count for contributing reviews", () => {
  const reviews = [
    { taste: 5, value: 1, portion: 1, temperature: 1, ingredientQuality: 1 },
    { taste: 1, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 }
  ];
  expect(foodQualityAverage(reviews)).toEqual({ average: 3, count: 2 });
  expect(
    foodQualityAverage([{ taste: 5, value: 1, portion: 1, temperature: 1, ingredientQuality: 1 }])
  ).toEqual({ average: 2.6, count: 1 });
  expect(foodQualityAverage([])).toEqual({ average: null, count: 0 });
});

it("applies the initial configurable ranking policy while displaying the unadjusted average", () => {
  const perfect = { taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 };
  const four = { taste: 4, value: 4, portion: 4, temperature: 4, ingredientQuality: 4 };
  expect(scoreFoodQuality([perfect])).toEqual({ average: 5, count: 1, rankingScore: 3.875 });
  expect(scoreFoodQuality([perfect, perfect, perfect]).rankingScore).toBe(4.25);
  expect(
    scoreFoodQuality([
      ...Array.from({ length: 4 }, () => perfect),
      ...Array.from({ length: 16 }, () => four)
    ]).rankingScore
  ).toBeCloseTo(4.108695652);
  expect(scoreFoodQuality([])).toEqual({ average: null, count: 0, rankingScore: null });
  expect(scoreFoodQuality([perfect], { baseline: 3.5, strength: 1 }).rankingScore).toBe(4.25);
});

it("rejects invalid ranking-policy configuration before calculating", () => {
  for (const prior of [
    { baseline: NaN, strength: 3 },
    { baseline: 0, strength: 3 },
    { baseline: 6, strength: 3 },
    { baseline: 3.5, strength: -1 },
    { baseline: 3.5, strength: Infinity }
  ]) {
    expect(() => scoreFoodQuality([], prior)).toThrow(RangeError);
  }
});

it("keeps valid extreme confidence strengths finite", () => {
  const perfect = { taste: 5, value: 5, portion: 5, temperature: 5, ingredientQuality: 5 };
  expect(
    scoreFoodQuality([perfect], { baseline: 3.5, strength: Number.MAX_VALUE }).rankingScore
  ).toBe(3.5);
});
