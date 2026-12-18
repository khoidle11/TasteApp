# TST-27 Combined Frontend Experience Implementation Guide

Linear scope: [TST-27](https://linear.app/khoile11/issue/TST-27/create-figma-visual-direction-and-design-system-starter), plus TST-52, TST-28–TST-31, and TST-36–TST-40.

## Outcome

This branch establishes one shared visual language and one fixture-backed route contract for the MVP frontend experience. The Figma source is the local file [TasteApp MVP — Visual System & Core Flows](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9). The product source remains [`docs/product/mvp-ui-mockup-brief.md`](../product/mvp-ui-mockup-brief.md), with domain language aligned to [`CONTEXT.md`](../../CONTEXT.md) and the route map in [`mvp-information-architecture.md`](../product/mvp-information-architecture.md).

## Decisions resolved during grilling

- Use one dish-first visual system across web and mobile; do not introduce a separate restaurant-first hierarchy.
- Keep food-quality rank visible when distance labels or radius filters are present. Distance narrows visibility; it does not silently reorder rank.
- Treat `Emerging`, low-sample, partial-match, signed-out, loading, empty, and error states as first-class view-model states.
- Use render-first food imagery. Spline remains exploration-only, and every image surface has a no-asset fallback.
- Keep public Restaurant pages dish-first. They show known RestaurantDishes and locations, not an overall Restaurant rank.
- Keep contribution and review forms behind typed contracts and explicit sign-in gates rather than hidden client-side inference.

## Route/view-model contract

| Route                                  | Ticket        | View model                            | Required states                                                     |
| -------------------------------------- | ------------- | ------------------------------------- | ------------------------------------------------------------------- |
| `/`                                    | TST-36        | `HomeViewModel`                       | signed-out, loading, empty, error                                   |
| `/dishes`                              | TST-37        | `CanonicalDishSearchResultsViewModel` | default, filtered, empty, signed-out, no-location                   |
| `/dishes/:canonicalDishSlug/rankings`  | TST-38        | `RestaurantDishRankingViewModel`      | #1, Emerging, saved, nearby, best-value, low-sample, loading, error |
| `/restaurant-dishes/:restaurantDishId` | TST-39        | `RestaurantDishDetailViewModel`       | signed-out, loading, error, missing-price, no-reviews               |
| `/restaurants/:restaurantSlug`         | TST-40/TST-31 | `RestaurantPageViewModel`             | known dishes, no locations, empty, add-missing-dish                 |
| `/reviews/new`                         | TST-29        | review form state                     | validation, sign-in gate, success, error                            |
| `/contribute`                          | TST-30        | contribution flow state               | unverified, validation, cancel, success, duplicate                  |
| `/dish-match`                          | TST-28        | match view model                      | full match first, partial match secondary, no silent rank changes   |

Implementation names are intentionally concrete: `SearchField`, `FilterChip`, `Tabs`, `RankCard`, `DishHero`, `TrustBadge`, `ReviewForm`, `ContributionForm`, `ActionBar`, and `NoAssetFallback`.

## Visual tokens

The Figma file contains five local variable collections: `TasteApp Primitives`, `TasteApp Color`, `TasteApp Layout`, `TasteApp Typography`, and `TasteApp Motion`. The web CSS mirrors the same values: warm canvas `#FFF9F4`, white surface, blush surface `#FFF0E8`, ink `#211C18`, action red `#B83D37`, evidence gold `#D18A24`, positive green `#2F7A58`, trust blue `#325D8C`, and error red `#B42318`.

Use 4 px base spacing, 12 px control radius, 18 px card radius, 28 px hero radius, 44 px minimum touch targets, and 180–240 ms UI transitions. Do not use neumorphism or place essential copy directly on a detailed render.

## TST-52 asset manifest

The first render set is `ramen-tonkotsu`, `dumplings`, `pizza`, `fried-chicken`, and `burger`. Each dish supports `hero`, `card`, and `thumb` roles with transparent PNG/WebP exports and the stable name `dish-<canonical-slug>-<role>-v<major>.<ext>`. The manifest must record ownership, source, license, review date, version, alt text, and the no-asset fallback. Hero and card images are lazy-loaded where they are not the first scan.

## Acceptance mapping

- Figma tokens, type/effect styles, component names, proof screens, accessibility annotations, state coverage, and asset manifest are on the single-page visual-system board.
- Web routes are fixture-backed so the product hierarchy can be reviewed before API wiring.
- Mobile keeps the same first-scan order and contributes the signed-in submission flow already present in the app.
- API transport and persistence remain out of this slice; replacing fixtures with application services is the next vertical slice.

## Test plan

- `pnpm run format:check`
- `pnpm run lint`
- `pnpm run typecheck`
- `pnpm run test`
- `pnpm run build`

The focused contract tests assert that an Emerging card, no-asset fallback, signed-out state, and explicit distance/rank fields remain valid. Route pages are intentionally deterministic and do not require Clerk or API state to render their fixture content.
