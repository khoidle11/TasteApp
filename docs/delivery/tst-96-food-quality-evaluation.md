# TST-96 Food Quality candidate evaluation

This is an evaluation, not an approved production formula. All examples use eligible, distinct contributors for one RestaurantDish–Location pair. The existing review service selects each contributor's latest eligible review; deleted, excluded and superseded reviews must not be supplied to this evaluator. Location attribution and catalog eligibility belong to that evidence-selection path, not the arithmetic. Test those behaviors through the existing review service and persistence tests.

Compare equal signal weights (20% each) with taste-weighted (taste 40%, remaining signals 15% each), using both raw mean and Bayesian mean. Bayesian examples use an illustrative fixed baseline 3.5 and strength 3; neither is approved. Candidate prior is independent of area and filters.

| Evidence      | Raw, either weighting | Bayesian, baseline 3.5 strength 3 |
| ------------- | --------------------: | --------------------------------: |
| One perfect   |                     5 |                             3.875 |
| Three perfect |                     5 |                              4.25 |
| Twenty at 4.2 |                   4.2 |                             4.109 |
| No evidence   |           unavailable |                       unavailable |

Three perfect reviews outrank twenty at 4.2 under this candidate, while one perfect review does not. With one perfect review, changing strength from 3 to 1 raises the Bayesian score from 3.875 to 4.25; changing baseline from 3.5 to 3 at strength 3 lowers it to 3.5. Sparse entries are therefore sensitive to these choices. A single review with taste 5 and the other four signals 1 scores 1.8 with equal weights and 2.6 with taste weighting before confidence adjustment. Conversely, increasing any one non-taste signal has less effect under taste weighting. These examples are not empirical calibration and the prior is not a guarantee against manipulation.

A mean treats each selected contributor equally and is sensitive to extreme ratings. Adding one all-1 review to twenty all-4 reviews changes raw score from 4 to 3.857; exclusion or deletion restores it to 4. Repeated visits from the same contributor do not increase count: the review service selects the latest eligible review, falling back after deletion or exclusion. Evidence from another Location cannot transfer. Scores and counts remain unchanged when filters or areas change; only eligible entries and ordinal ranks change. Deterministic ties use full precision, then count, then RestaurantDish and Location IDs; rounding is display-only. Zero reviews have neither score nor rank. Emerging is a separate lifecycle and is not inferred from count in this evaluation.

Before TST-13 production implementation, the founder must approve the formula, signal weights, baseline, strength, display precision and tuning authority after reviewing representative real distributions, manipulation and value/portion/temperature tradeoffs. Until then these calculations are comparison tools only; they do not establish an approved scoring policy. A fixed global prior avoids area-dependent score changes but can systematically favor or penalize groups whose true distribution differs from the baseline. Averages can conceal disagreement or low scores in individual dimensions.
