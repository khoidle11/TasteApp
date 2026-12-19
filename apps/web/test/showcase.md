# TST-50 mobile web previews

Run `pnpm --filter @tasteapp/contracts build` and `pnpm exec vite apps/web --host 127.0.0.1` from the workspace root. Open `/test/showcase.html`. The test entry is outside Next routes and public assets. Check the production build's app-paths manifest for absence of preview routes.

Search edits, filter toggles, ranking variants and feedback examples are independent. Select a dish, then Save or Review. Simulated sign-in keeps the selection and waits for another action. Report opens a reason sheet. No information leaves the preview.

The [TST-27 visual system](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9) maps to the existing web surface, action, radius and typography tokens in app/styles.css. RankCard retains DishHero and Badge. SearchField, FilterChip, DishActions, ReviewSignals, SignInGate and ReportSheet expose native HTML semantics and page callbacks. Keep session logic, ranking, persistence and backend actions in page code. Reuse contract values and token meanings in Expo, where native controls and gesture handling need separate previews once built. Ranking and hero visuals remain provisional.
