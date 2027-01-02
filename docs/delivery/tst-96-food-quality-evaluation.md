# TST-96 Food Quality ranking decision and evaluation

The founder approved the following initial configurable ranking policy for TST-13, following the [TST-28 Dish Ranking UX](https://linear.app/khoile11/issue/TST-28) direction and the [review and ranking implementation guide](review-ranking-core-tdd-implementation-guide.md). It is a starting rule to evaluate and tune with representative real data, not a calibrated or permanent claim. Display the actual unadjusted average and contributing review count, with an explanation that rankings also account for the number of reviews. A confidence-adjusted ranking score may differ and must not be labeled as that average. The displayed average weights taste at 40%, and value, portion, temperature and ingredient quality at 15% each. Its final display scale and precision remain open. All examples use eligible, distinct contributors for one RestaurantDish–Location pair. The existing review service selects each contributor's latest eligible review; deleted, excluded and superseded reviews must not be supplied to this evaluator. Location attribution and catalog eligibility belong to that evidence-selection path, not the arithmetic. Test those behaviors through the existing review service and persistence tests.

Compare equal signal weights (20% each) with taste-weighted (taste 40%, remaining signals 15% each), using both raw mean and Bayesian mean. The selected initial ranking policy applies the Bayesian calculation to the taste-weighted average, with fixed reference 3.5 and strength three contributing reviews: `(n * raw + 3 * 3.5) / (n + 3)`. Both parameters are configurable and independent of area and filters. Equal-weight and raw ranking results remain comparison candidates, not the selected ranking policy.

| Evidence      | Raw, either weighting | Bayesian, baseline 3.5 strength 3 |
| ------------- | --------------------: | --------------------------------: |
| One perfect   |                     5 |                             3.875 |
| Three perfect |                     5 |                              4.25 |
| Twenty at 4.2 |                   4.2 |                             4.109 |
| No evidence   |           unavailable |                       unavailable |

Three perfect reviews outrank twenty at 4.2 under this candidate, while one perfect review does not. With one perfect review, changing strength from 3 to 1 raises the Bayesian score from 3.875 to 4.25; changing baseline from 3.5 to 3 at strength 3 lowers it to 3.5. Sparse entries are therefore sensitive to these choices. A single review with taste 5 and the other four signals 1 scores 1.8 with equal weights and 2.6 with taste weighting before confidence adjustment. Conversely, increasing any one non-taste signal has less effect under taste weighting. These examples are not empirical calibration and the prior is not a guarantee against manipulation.

A mean treats each selected contributor equally and is sensitive to extreme ratings. Adding one all-1 review to twenty all-4 reviews changes raw score from 4 to 3.857; exclusion or deletion restores it to 4. Repeated visits from the same contributor do not increase count: the review service selects the latest eligible review, falling back after deletion or exclusion. Evidence from another Location cannot transfer. Scores and counts remain unchanged when filters or areas change; only eligible entries and ordinal ranks change. Deterministic ties use full precision, then count, then RestaurantDish and Location IDs; rounding is display-only. Zero reviews have neither score nor rank. Emerging follows [ADR 0026](../adr/0026-retain-emerging-graduation-until-evidence-resets.md). For example, a newly listed entry with three perfect reviews can still be Emerging during the minimum age period and outrank an established entry with twenty reviews averaging 4.2. Graduation leaves the score unchanged.

The founder approves changes to the ranking policy and its configurable parameters after reviewing representative real distributions, manipulation and value/portion/temperature tradeoffs. Display precision remains open. The initial values have not been calibrated against representative real data; assess ranking stability and sparse-area effects before tuning. TST-13 owns production integration. A fixed global prior avoids area-dependent score changes but can systematically favor or penalize groups whose true distribution differs from the baseline. Averages can conceal disagreement or low scores in individual dimensions.

## Reproducible comparison

The named fixtures and all four outputs are asserted in `apps/api/test/food-quality-evaluation.test.ts`; run `cd apps/api && pnpm exec vitest run test/food-quality-evaluation.test.ts`. The table shows score / rank, rounded to three decimals for readability. Ranking uses full precision. Three-perfect has three all-5 reviews; one-perfect has one; twenty-good has four all-5 and sixteen all-4 reviews; outlier has twenty all-4 and one all-1; taste-only has one review with taste 5 and other signals 1. Unreviewed has no eligible reviews.

| Entry         | Equal raw | Equal Bayesian | Taste raw | Taste Bayesian |
| ------------- | --------- | -------------- | --------- | -------------- |
| three-perfect | 5 / 1     | 4.250 / 1      | 5 / 1     | 4.250 / 1      |
| one-perfect   | 5 / 2     | 3.875 / 3      | 5 / 2     | 3.875 / 3      |
| twenty-good   | 4.2 / 3   | 4.109 / 2      | 4.2 / 3   | 4.109 / 2      |
| outlier       | 3.857 / 4 | 3.813 / 4      | 3.857 / 4 | 3.813 / 4      |
| taste-only    | 1.8 / 5   | 3.075 / 5      | 2.6 / 5   | 3.275 / 5      |
| unreviewed    | —         | —              | —         | —              |

The review service test passes its selected distinct contributor evidence into the evaluator using an in-memory repository fixture. This verifies the application seam and deduplication; it does not establish that deleted, excluded, or wrong-Location records are filtered by the real database adapter. Those lifecycle and eligibility guarantees remain dependent on TST-12's database integration tests and must also be verified when TST-13 connects this boundary. The [area discovery integration](tst-98-area-resolution-seam.md) applies the initial policy after geographic and Menu Item filtering. The ranking page shows one decimal place for the unadjusted average during the pilot.
