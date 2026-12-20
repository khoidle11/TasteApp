# Dish imagery handoff

[ADR 0023](../adr/0023-render-first-food-assets.md) records the existing offline-rendering baseline for the [MVP brief](../product/mvp-ui-mockup-brief.md). [TST-52](https://linear.app/khoile11/issue/TST-52/define-glossy-3d-food-asset-pipeline-for-figma-and-frontend) supplies images to the [TST-27 visual system](https://linear.app/khoile11/issue/TST-27/create-figma-visual-direction-and-design-system-starter). The MVP pipeline decision is reopened while TST-52 compares static, drag-rotation, scroll-motion, and combined treatments. The manifest, specifications, and web proofs below describe the existing rendered-asset candidate. Final selection requires real-user and device evaluation, including native feasibility.

## Review manifest

TasteApp design owns each entry. All are version 1 candidates with a centered focal point (50%, 50%). Every row targets hero, card and thumbnail roles. Only the linked hero samples exist. All rows fall back to the decorative plate silhouette and visible Canonical Dish name. Use the more specific fixture slug for the spicy bowl, never a fuzzy match to the board's general `ramen-tonkotsu` concept.

| Canonical slug       | Image description for alt text                      | Source and status                                                                                   | License / approval date |
| -------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------- |
| spicy-tonkotsu-ramen | Spicy tonkotsu ramen with chashu, egg and chili oil | [Generated sample](../../apps/web/test/fixtures/dish-spicy-tonkotsu-ramen-hero-v1.png), review only | Pending / none          |
| dumplings            | Five golden dumplings with sesame and scallions     | [Generated sample](../../apps/web/test/fixtures/dish-dumplings-hero-v1.png), review only            | Pending / none          |
| pizza                | Margherita pizza with basil and mozzarella          | Planned, no source                                                                                  | None / none             |
| fried-chicken        | Golden fried chicken with a craggy crust            | Planned, no source                                                                                  | None / none             |
| burger               | Cheeseburger with lettuce on a toasted bun          | Planned, no source                                                                                  | None / none             |

The two samples were generated from text with OpenAI image generation on 2026-12-18. No input photos, restaurant assets or commissioned Blender scenes were used. Source output IDs are `03ad7bd4-8c7e-4b2c-8dac-32a07db61051` (ramen) and `081d6525-f87f-41cc-aab7-ef4dd71b98e2` (dumplings). Each 1254 px square transparent output was resized with Sharp to WebP quality 86 and indexed PNG quality 85. Rights clearance, art approval and live Figma placement remain open. Keep these illustrations under `apps/web/test/fixtures/` and outside public assets. They illustrate a Canonical Dish, never a Review Photo or proof of a specific Restaurant's food.

## Export and delivery

Use an offline square sRGB render with alpha, 70 mm equivalent lens, camera around 35° above horizontal, broad warm upper-left key and soft right fill. Center the food, keep the rim and neutral contact shadow inside the frame, and leave at least 5% clear on each side. Check edges on blush and ink at actual sizes. Keep all text on a separate solid surface.

| Role      | Square pixels           | Max transfer per file         | Usage                                                                                           |
| --------- | ----------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------- |
| hero      | 960 desktop, 640 mobile | 350 KB desktop, 220 KB mobile | One visible hero. Use the small file through 800 CSS px. Fit inside the panel without cropping. |
| card      | 480                     | 180 KB                        | One selected card, up to 240 CSS px                                                             |
| thumbnail | 160                     | 40 KB                         | Up to 80 CSS px, omit in dense rankings by default                                              |

Use `dish-<canonical-slug>-<role>-v<major>` with a `.webp` and transparent `.png` fallback. The smaller hero WebP adds `-640` before its extension. A single 640 px PNG serves both hero sizes. On mobile bundle the PNG for native Image with contain sizing. Use native WebP only where supported. If alpha cannot be displayed, omit the image. Lazy-load below the fold, never preload a sample or both formats. Consider one matching preload only after measuring an approved above-fold hero and honoring data savings. Record any budget exception, approver and measurement here.

1. Add the exact Canonical Dish slug, owner, source scene or receipt, rights evidence, proposed alt text and focal point here. Increment the major version when replacing a reviewed render.
2. Place the same PNG in [Figma](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9) as a Fit fill in DishHero. Compare light, dark, narrow and desktop instances with the browser. Record node links, license, reviewer and review date before promotion.
3. Only after approval copy exports to `apps/web/public/dishes/` and the approved native asset bundle. Supply the reviewed extensionless base path, alt and exact slug as `heroAsset` on Home or Detail with matching `hasAsset` on the detail card. Leave unrelated cards unchanged. Use empty alt for redundant decorative art.
4. Keep names, Restaurant and Location, rank, price, distance, highlights, trust labels and actions outside the image. Retain the static silhouette when the image is absent, loading, blocked or data saving is signaled. Reduced motion uses the same static artwork, without animation.

## Browser proof

Run `pnpm --filter @tasteapp/contracts build` and `pnpm exec vite apps/web --host 127.0.0.1` from the root. Open `/test/hero-preview.html` at the printed local origin. This harness mounts the real web scaffold with synthetic data outside Next and Clerk. It has no public app route.

- Inspect ramen at 1440 px and `?dumplings&dark` at 390 px. Swap backgrounds with `?dark` and `?dumplings`. Press Tab six times for the save action, `?home` for search or `?ranking` for the first filter. Check the blue outline and 44 px targets.
- At 320 px, check both the second result and the Thin data label. Open `?missing` and confirm no dish request. Block WebP to exercise PNG recovery, then block both formats. Simulate Save-Data before load and reduced motion separately. Keep the same layout and text in every case.

Chrome captures from the review harness show [desktop Home with search focus](tst-52/home-search.png), [desktop detail with save focus](tst-52/desktop-detail.png), [mobile detail on ink](tst-52/mobile-detail.png) and [narrow ranking without image requests](tst-52/ranking.png). These are web proofs. Figma review is still required.
