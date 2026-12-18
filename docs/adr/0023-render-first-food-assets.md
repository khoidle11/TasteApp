# Render-first glossy food assets

TasteApp will treat glossy food imagery as an offline render pipeline, not as a runtime 3D dependency. Blender or an equivalent renderer produces transparent hero, card, and thumbnail exports; Figma compositions and frontend surfaces consume those exports through a small manifest. Spline may be used for visual exploration, but it is not an MVP runtime requirement.

This keeps the food-editorial direction achievable on web and mobile, makes licensing and review auditable, and gives every surface a deterministic no-asset fallback. It trades away interactive 3D depth in MVP for predictable loading, accessibility, and a smaller frontend surface area.

## Consequences

- Every asset has a canonical dish slug, role, major version, source, license, owner, and review date.
- Naming is stable: `dish-<canonical-slug>-<role>-v<major>.<ext>`.
- Transparent PNG/WebP exports are lazy-loaded and budgeted by role and device context.
- A missing or unapproved render never blocks discovery; the UI falls back to a dish silhouette, canonical dish name, and alt text.
- Motion is limited to lightweight UI transitions and honors the reduced-motion token.
- A future runtime 3D dependency would require a new ADR because it changes performance, accessibility, and deployment tradeoffs.
