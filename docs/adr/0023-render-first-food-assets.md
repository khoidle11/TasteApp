# Render-first glossy food assets

**Status:** Reopened by [TST-52](https://linear.app/khoile11/issue/TST-52/define-glossy-3d-food-asset-pipeline-for-figma-and-frontend). The render-first approach below is the existing baseline and one candidate for the final MVP pipeline. The decision awaits prototype comparison and evaluation.

In the render-first approach, Blender or an equivalent renderer produces transparent hero, card, and thumbnail exports. Figma compositions and frontend surfaces consume those exports through a small manifest. Interactive 3D remains a candidate for evaluation.

This keeps the food-editorial direction achievable on web and mobile, makes licensing and review auditable, and gives every surface a deterministic no-asset fallback. It trades away interactive 3D depth in MVP for predictable loading, accessibility, and a smaller frontend surface area.

## Consequences of the render-first approach

- Every asset has a canonical dish slug, role, major version, source, license, owner, and review date.
- Naming is stable: `dish-<canonical-slug>-<role>-v<major>.<ext>`.
- Transparent PNG/WebP exports are lazy-loaded and budgeted by role and device context.
- A missing or unapproved render never blocks discovery; the UI falls back to a dish silhouette, canonical dish name, and alt text.
- Motion is limited to lightweight UI transitions and honors the reduced-motion token.
- A future runtime 3D dependency would require a new ADR because it changes performance, accessibility, and deployment tradeoffs.

## Decision to revisit

Compare the same ramen illustration on the RestaurantDish detail page as a still render, horizontal drag rotation, subtle scroll-based motion, and combined rotation and scroll motion. Rotation should stop outside interaction. Verify vertical and diagonal scrolling, accessible controls, reduced-motion behavior, and the still fallback. Keep the food illustration clearly labeled and display a restaurant-specific photo when available.

Evaluate the four treatments with real users on iPhone and Android, including a slower connection. Observe scrolling, rotation where supported, finding review information, loading, and responsiveness. Check native feasibility, implementation and ongoing costs, usefulness, visual appeal, accessibility, and failure fallbacks. Record the evidence and select the MVP pipeline in TST-52. The existing render specifications and browser proof remain available in the [dish imagery handoff](../delivery/tst-52-dish-assets.md).
