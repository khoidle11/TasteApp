# TasteApp MVP UI Mockup Brief

Linear issue: [TST-26](https://linear.app/khoile11/issue/TST-26/define-tasteapp-mvp-information-architecture)
Related IA artifact: [TasteApp MVP Information Architecture](https://www.figma.com/board/da3SzJ39QTKTLdKYDgDlQi?utm_source=codex&utm_content=edit_in_figjam&oai_id=&request_id=7f2ff7ba-521c-4b49-b2d1-19abc84b54df)

This brief describes the visual direction and interface mockups needed before TasteApp implementation. It should guide Figma AI, UI generators, and human designers without forcing the app into a generic restaurant-review pattern.

## Creative Direction

The final direction is **tactile food editorial**: glossy 3D dish heroes paired with a quiet, high-confidence ranking interface. TasteApp should feel appetizing and distinctive without making the interface compete with the food or the evidence behind a ranking.

The 3D objects borrow from skeuomorphism—real food texture, rounded physical surfaces, gloss, and depth—but the controls stay modern, legible, and fast. Use the visual restraint of the Rivian reference for navigation and hierarchy, and the food-forward energy of the 3D reference for dish moments. This is not a retro interface and it is not neumorphism: avoid pressed-in controls, low-contrast embossed surfaces, decorative chrome, or shadows that make text harder to read.

The product promise comes before the style. A user should understand the dish, the place, the rank, the distance, and the reason to trust the result before noticing the visual treatment.

## Design Critique And Recommendation

### What the current direction gets right

- It gives TasteApp a memorable identity instead of defaulting to a generic restaurant-review feed.
- It correctly makes the dish the hero object and keeps the RestaurantDish—not the restaurant overall—as the unit of comparison.
- Rounded surfaces, coral actions, and physical food objects are emotionally appropriate for craving-led discovery.
- The brief already protects important product truths: list-first discovery, visible distance tradeoffs, Emerging states, food-quality evidence, and plain-language copy.

### Where the current direction is underspecified

- “Glossy 3D skeuomorphic” is a mood, not a system. Without rules for scale, frequency, contrast, and state behavior, every screen can become a different visual experiment.
- The brief describes the hero more precisely than the ranking card. That risks making the app beautiful at the top of the page but slow to scan when users compare several dishes.
- There are no concrete tokens for color, type, spacing, radius, elevation, or motion, so frontend work would still require too much interpretation.
- The current direction does not say when to omit imagery. A 3D render in every row would add payload, visual noise, and production cost without helping comparison.
- Accessibility, reduced motion, low-data behavior, keyboard focus, and text-over-image rules are absent. These are product-quality requirements, not polish.
- “Skeuomorphic” can pull designers toward decorative surfaces. The safer implementation target is a calm editorial utility layer with tactile food accents.

### How I would design it from goal and audience alone

If the only inputs were “help people find the best version of a dish nearby” and “serve food seekers, reviewers, and contributors,” I would start with a warm editorial utility product:

1. **Craving speed:** one dominant search action, fast scan patterns, short labels, and location context that never hides the food-quality rank.
2. **Decision confidence:** rank, distance, price, review count, Emerging state, and a short “why people like it” summary are visually prior to decoration.
3. **Food desire:** one expressive dish image or render creates appetite and memory on the home, selected-result, and detail surfaces.
4. **Contribution momentum:** forms feel like helping fill a missing menu, not operating a database; one idea per screen, clear progress, and friendly confirmation.
5. **Trust without bureaucracy:** reports, unverified submissions, and thin evidence are calm, explicit, and never hidden behind a polished visual.

That approach is less visually maximal than the current reference, but it is easier to scan, more resilient with incomplete catalog data, cheaper to ship, and safer for accessibility. The recommendation is therefore to keep the 3D food identity while making the UI itself restrained: **glossy dish, quiet interface**.

### Final visual rules

- Use 3D food prominently on Home/Search hero moments, selected ranking cards, RestaurantDish Detail, and Group Dish Match highlights. Use small crops or no image in dense lists, forms, reports, and moderation states.
- Keep the first scan order consistent: dish name → restaurant/location → rank or match label → distance/price → food highlights → action.
- Use one primary accent family (tomato/coral) for actions and one evidence accent family (gold/green) for food highlights. Do not let every status become a new saturated color.
- Reserve dark glossy panels for a single hero or selected moment. Do not use dark panels for the entire ranking page or for long-form forms.
- Use no more than two elevation levels: raised cards and floating action bars. Borders and spacing should do most of the separation work.
- Never place essential text directly over a detailed render. Use a solid or translucent scrim with tested contrast, or place the text in a separate surface.
- Treat `#1`, `Emerging`, `Nearby`, `Best Value`, `Chain candidate`, `Unverified`, and verification states as semantic labels with consistent anatomy, not decorative stickers.
- Every interactive control needs default, pressed, focus, disabled, loading, success, and error behavior where relevant. Provide reduced-motion behavior for floating bars, hero transitions, and 3D motion.

### Starter tokens for the final system

These values are a starting contract for Figma and frontend; they should be represented as named variables/tokens rather than copied as one-off values.

| Token group       | Starter values                              | Use                                                             |
| ----------------- | ------------------------------------------- | --------------------------------------------------------------- |
| Canvas / surfaces | `#FFF9F4`, `#FFFFFF`, `#FFF0E8`             | Warm page canvas, cards, selected surfaces                      |
| Ink               | `#211C18`, `#6D625A`, `#A0958C`             | Primary, secondary, and disabled text                           |
| Action            | `#B83D37`, `#E65C52`, `#FFE4DF`             | Accessible primary action, illustration coral, soft action tint |
| Evidence          | `#D18A24`, `#2F7A58`, `#E8F3EC`             | Value/quality highlights, positive evidence, positive tint      |
| Trust / risk      | `#325D8C`, `#B42318`, `#FDECEC`             | Informational state, report/error state, error tint             |
| Type scale        | `32/38`, `24/30`, `18/24`, `16/24`, `13/18` | Display, title, section, body, caption                          |
| Shape             | `12`, `18`, `28` radius                     | Controls, cards, hero surfaces                                  |
| Spacing           | 4 px base; 8/12/16/24/32/48                 | Consistent rhythm across mobile and web                         |
| Elevation         | `card`, `floating` only                     | Two named shadows; no ad-hoc shadow values                      |

The primary action color must be tested with white text in Figma and in code. If a surface does not meet contrast, use the darker action token for text and controls. Small text, focus rings, and status labels must not rely on color alone.

### UR5 / final-design quality bar

Treat the visual foundation as complete only when a new agent can build a screen without inventing visual rules. The handoff must include:

- named Figma variables for color, type, spacing, radius, elevation, and motion;
- component variants with anatomy and states, including empty, loading, error, signed-out, unverified, Emerging, and thin-data cases;
- at least one mobile and one responsive web composition showing the same system at different densities;
- a clear 3D asset placement rule and a no-asset fallback for every hero/list component;
- annotated examples for ranking, Group Dish Match, review, contribution, report, and public SEO surfaces;
- accessibility notes for contrast, focus, touch targets, reduced motion, alt text, and text-over-image behavior;
- implementation names that map one-to-one to frontend primitives and page view models.

## Style Prompt

Create a mobile-first UI for TasteApp, a dish-first food ranking app. Use a playful glossy 3D skeuomorphic style with rounded cards, soft white surfaces, large dish hero objects, subtle food-pattern backgrounds, coral action buttons, warm highlights, and dark glossy feature panels. The product should feel fun, premium, and food-focused without becoming childish.

The interface should center `RestaurantDish` rankings, not restaurant-wide ratings. Users search for a `Canonical Dish`, compare restaurant-specific versions of that dish, match a small selected list of dishes to places where all of them are strong, open a simple RestaurantDish detail page, review the dish through food-quality signals, save items, contribute missing catalog data, and report incorrect or harmful content.

Use clear everyday labels in the mockups. Avoid overly technical product language on screen. Domain language can guide the design, but the user-facing UI should say things like "Best ramen near you", "Find a place for both", "Review this dish", "Save", "Report", and "Add a missing dish".

## Visual Ingredients

- Large glossy 3D dish illustrations, sometimes breaking out of card bounds.
- Rounded white cards with soft shadows and enough spacing to feel touchable.
- Floating bottom bars for the most important page action.
- Coral/orange circular action buttons for primary actions.
- Dark glossy hero panels for selected dish detail moments.
- Pill filters for price, diet, and open now, with numerical mileage options and one subtle Convenience switch.
- Ranking badges like `#1`, `Emerging`, `Nearby`, and `Best Value`.
- Soft blush, cream, white, charcoal, tomato/coral, fresh green, and golden rating accents.
- Food-pattern backgrounds used sparingly behind hero sections.
- Clean, rounded typography with big dish names and compact supporting text.

## Software Direction For 3D Assets

The food reference image most likely combines a UI design tool with externally made 3D assets. From the screenshot alone, the exact software cannot be proven. A likely stack is Figma for UI composition plus Blender, Cinema 4D, Spline, or Adobe Dimension/Substance for the glossy 3D food models and renders. For TasteApp, use Figma for screen layouts and either Blender or Spline for custom 3D dish assets. Blender is better for high-quality food realism and reusable render pipelines; Spline is faster for web-native playful 3D exploration.

## Mockups Needed

### 1. Mobile Home / Search

Purpose: give users a dish-first entry point without pretending TasteApp is a general restaurant feed.

Needed screens:

- Default signed-in Search tab with location selector and Canonical Dish search.
- Signed-out Search tab with public discovery and sign-in prompts only when needed.
- Search focused state with suggested Canonical Dishes.
- Event-aware dish moments, only when they add dish value.

Important refinement:

Do not use a generic "review or contribute" floating prompt on the home screen unless it is tied to a clear food moment. It does not help the dish-first promise by itself. It becomes valuable when connected to a specific dish event, such as Taco Tuesday, Fryday, National Dumpling Day, a local ramen week, or a spike in discussion around a dish.

Trending should be defined by real product signals, not generic popularity:

- Spikes in recent Dish Reviews for a Canonical Dish.
- Spikes in a specific food-quality signal, such as crispiness, broth richness, value, or portion.
- Spikes in RestaurantDish saves or check-ins.
- Spikes in ordered dishes if TasteApp later receives order data.
- Personalized trend cards based on the TasteApp User's saved items, reviews, check-ins, and repeated dish interests.

MVP note:

Consider adding a lightweight dish check-in feature. A check-in is not a full Dish Review; it says "I ate this RestaurantDish" or "I tried this dish today." It can feed trending, user history, and later gamification without forcing users to write a full review every time.

### 2. Canonical Dish Search Results

Purpose: show matching Canonical Dishes before the user chooses one to view its RestaurantDish rankings.

Needed screens:

- Search results for a query like "tonkotsu ramen".
- Empty search result with "Add missing dish" path.
- Filtered result state with distance, price, and diet pills.
- Explanation of food-quality rank versus convenience.

#### MVP search and ranking decisions

- Use a single accessible switch labeled “Convenience” with a visible on/off position. Leave it off by default without labeling the default mode. Keep Food Quality evidence visible in both states. Give the active Convenience rank and distance prominence while retaining Food Quality rank, the unadjusted average and contributing review count. Explain that rankings also account for the number of reviews; do not label an adjusted ranking score as the displayed average. The [TST-96 policy](../delivery/tst-96-food-quality-evaluation.md) uses a five-point scale and a configurable confidence adjustment; a separate numerical Convenience score is deferred.
- Accept a natural area input without ZIP-specific hints; the backend resolves ZIP, city, county, or state. Explain allowed input only when invalid; use the agreed empty state for valid areas without results. Show numeric mileage options without exposing centroid mechanics. TST-98 tracks resolution and ambiguity.
- Use a compact scrollable, paginated ranking list rather than bulky bubble cards. Preserve active area, filters, and rank context across pages.

- Dish searches show matching Canonical Dishes; the user selects one before viewing its RestaurantDish rankings. Browsing matches requires no area. If no area is established after selecting a dish, first offer to use device location. If declined or unavailable, offer natural typed area input. The first results screen shows the active area and a Change area action. Reuse a previously selected area for subsequent dishes. A granted device location defaults to a 10-mile radius centered on that point, which is also the distance origin. If no Canonical Dish matches, show “No dishes found” and offer a way to suggest the missing dish without signing in; send suggestions for review. Require only the dish name and make the description optional.

- Show only eligible Locations in ranking results, with each Location’s own distance and availability. Review attribution follows ADR 0025. Each Location contributes its own evidence.
- A Dish Ranking compares RestaurantDishes within one selected geographic boundary: a ZIP code, city, county, state, radius, or a map area when a map is available. Selecting a different boundary replaces the previous one. Returning to ZIP search restores the previous ZIP; always show the active boundary.
- A radius is centered on the selected Search Location. The center of the selected ZIP, city, county, state, or map area is the default distance origin. Label distances approximate. Let users optionally adjust the distance origin on the map, without requiring map selection up front or prompting for a separate origin when Convenience Mode is enabled. Remember the selected area and adjusted origin for the session. The boundary determines eligibility and the Search Location determines distance. A granted device location defaults to a 10-mile radius centered on that point.
- Include the results map alongside the default list in MVP. Search this area applies the preview circle, using the active radius or 10 miles from a named area. Adjusting distance independently leaves the committed boundary in place. After a map move, keep the previous results and show an “Area changed” cue until the user taps “Search this area.”
- Calculate Food Quality ranks within the selected geographic area. Review volume contributes to the ranking, but an exceptional Emerging entry can outrank an established one. Show the review count and Emerging label. TST-28 specifies the interface; TST-96 defines the initial ranking policy.
- Default to Food Quality at the start of each fresh session. Carry the selected ranking mode over when selecting a new Canonical Dish during the session.
- Convenience Mode orders ranked entries by distance alone and shows both their Convenience rank and Food Quality rank. Opening hours do not affect ranking. When distance is unavailable, show confirmed area matches after distance-ranked entries, labeled “Distance unavailable” and without a Convenience rank. Do not present an entry as a confirmed area match when its presence in the area cannot be established.
- RestaurantDishes with zero reviews appear in a separate “Not yet ranked” section without either rank. In Convenience Mode, order this section by distance when available and keep it unnumbered.
- When no RestaurantDishes exist in the selected area before filters, offer “Change area” and “Suggest a missing place.” Missing place suggestions are available without signing in and are submitted for review; require place name and location, with other details optional. A location description is acceptable for a Food Truck without a stable address.
- When a signed-out user chooses Save or Review, ask them to sign in and return them to the same RestaurantDish to complete the action; do not submit it automatically.
- When filters yield no results, show “No matching dishes,” a primary “Clear filters” action that clears price, dietary, and Open now filters while preserving the area and selected ranking mode, a secondary “Change area” action, and a playful bubble saying “Some places are still filling in the blanks 🍜”.
- MVP includes price, dietary, and Open now filters. Reset these filters when the user selects a new Canonical Dish while retaining the selected area. Exclude results when the information needed to confirm a selected filter is unavailable, including unknown hours for Open now. Active filters narrow the eligible set and Food Quality ranks are recalculated among matching results. Filtering by price is distinct from ranking by price; price as a ranking mode is a later iteration, not an MVP ranking mode.

### 3. RestaurantDish Ranking Page

Purpose: provide the main comparison page after selecting a Canonical Dish, before opening one specific RestaurantDish.

This is not the same as the detail page. It is the ranked list that comes after search results when the user chooses a Canonical Dish such as "tonkotsu ramen." Each ranking card can then lead into the RestaurantDish Detail screen.

Needed screens:

- Ranked list for one Canonical Dish.
- Ranking card variants for `#1`, `Emerging`, saved, nearby, and best value.
- Filter/sort tray with distance and simple preference controls.
- Ranking card selected state.
- Primary action labels such as "Review this dish" or "Save", not the internal term "CTA".

Visual guidance:

Use compact, scrollable, paginated rows with the rank, unadjusted Food Quality average and contributing review count clearly visible. Reserve expressive dish imagery for a selected item or detail view. Keep the active area, mode, and filters clear.

### 4. RestaurantDish Detail

Purpose: show one restaurant-specific version of one dish.

This page is reached by selecting a ranking card from the RestaurantDish Ranking Page, selecting a RestaurantDish from a Restaurant page, opening a saved RestaurantDish, or landing on a public SEO RestaurantDish URL.

Needed screens:

- Hero state with large 3D dish object, dish name, Restaurant, Location, price/range if known, and rank context.
- Simple food-quality summary.
- Dish Reviews list.
- Floating bottom bar with Save, Review, and Report.
- Signed-out state where Save and Review ask for sign-in.

Clarification for "food-quality summary":

This should not feel technical. It is a simple readable summary of the required Dish Review inputs: taste, value, portion, temperature, and ingredient quality. Example: "Loved for rich broth, strong value, and generous portions." Designers can show a few friendly score chips or short phrases instead of a complicated score breakdown.

### 5. Group Dish Match

Purpose: help a small group find one Restaurant or Location where multiple selected dishes are all worth eating.

This is the pizza-plus-fried-chicken moment: users should feel like they are picking cravings, not configuring an algorithm. The screen should still make tradeoffs obvious, especially when one dish is highly ranked and another is only Emerging.

Needed screens:

- Dish picker with two selected Canonical Dishes and an affordance to add another.
- Match results for a combination such as "pizza + fried chicken".
- Result card showing the place, distance, overall match label, and per-dish evidence.
- Tradeoff state where a place is excellent for one dish but weaker or Emerging for another.
- Partial Match state where one selected dish is carrying the result and another selected dish is missing, under-reviewed, or only Emerging.
- Empty or thin-data state with a path to add a missing dish at a place.

Design guidance:

Use plain labels such as "Best for both", "Reliable for both", "Great pizza, Emerging fried chicken", and "Missing fried chicken reviews". Do not show a black-box AI score. The interface can say "match" or "fit", but it should also show why. For a search with multiple selected dishes, full matches should appear before Partial Matches; if a user opens a Partial Match, the detail view should make clear which selected dish drove the result.

### 6. Create Dish Review

Purpose: let a signed-in TasteApp User review one RestaurantDish with structured food signals.

How users reach it:

- Tap "Review this dish" from RestaurantDish Detail.
- Tap a review action from a ranking card.
- Tap from Account when continuing a draft review.
- Tap from a post-check-in prompt if the user checked in with a RestaurantDish.

Needed screens:

- Review intro confirming the RestaurantDish being reviewed.
- Required food-quality steps: taste, value, portion, temperature, ingredient quality.
- Optional written note.
- Relevant auxiliary prompt when applicable, such as crispiness for fried food or broth richness for ramen.
- Review submitted confirmation returning to RestaurantDish Detail.

### 7. Catalog Contribution

Provide two diner-facing experiences with distinct entry points.

Add a missing dish starts from a Restaurant page, Dish Ranking page, or dish search. Prefill the selected Restaurant, serving Location and dish concept wherever known. If the place is unknown, offer a searchable list of nearby Locations using the session Search Location. Skip steps for information already available. Show photos in the searchable preset dish picker, retain the exact menu name, and check existing items as the user types. A matching item opens the existing dish for review; this flow never edits it. Use separate Next and Back steps for choosing the dish, its menu name and confirmation with optional price. After submission offer Review this dish.

Directory updates are a separate, straightforward flow for adding Restaurants or Locations and suggesting corrections to existing Restaurant and Menu Item facts. Prefill context, use nearby places and natural search, and confirm a provider-standardized address before submitting when address lookup is available. Provider failure must remain explicit and allow the diner to correct or submit the original information. All submissions and competing corrections remain subject to the independent verification workflow in TST-82. AI-assisted catalog maintenance is a separate future workflow. Do not expose internal record IDs or moderation decisions in the diner flow.

### 8. Saved Items

Purpose: give signed-in users a personal return path to dishes and restaurants.

Needed screens:

- Saved RestaurantDishes.
- Saved Canonical Dishes.
- Saved Restaurants.
- Empty saved state.
- Personalized prompt based on saved habits.

Open question:

Decide whether MVP Saved Items should include Canonical Dishes, or whether MVP should start with RestaurantDishes and Restaurants only.

### 9. Restaurant Page

Purpose: show what a Restaurant is known for without turning TasteApp into restaurant-wide ratings.

Needed screens:

- Restaurant profile header.
- Location list.
- Known RestaurantDishes.
- Empty state when a Restaurant has no ranked dishes yet.
- Add missing dish path.

Design guidance:

Do not emphasize a restaurant-wide score. The strongest cards on the page should be RestaurantDishes.

### 10. Report Flow

Purpose: let users report incorrect, harmful, duplicate, or low-quality content.

Needed screens:

- Report entry from RestaurantDish Detail.
- Report entry from a Dish Review.
- Reason picker.
- Short optional note.
- Confirmation state.

Design guidance:

Keep this calm, trustworthy, and brief. A Report is a moderation signal, not an automatic punishment or removal.

### 11. Web Public SEO Pages

Purpose: let TasteApp acquire users from search engines while preserving the dish-first model.

Needed screens:

- Public Canonical Dish page, such as "Best tonkotsu ramen near Austin".
- Public Restaurant page showing known RestaurantDishes.
- Public RestaurantDish page showing dish evidence and reviews.
- Signed-out prompts to save, review, or contribute.

Clarification:

These are public web pages, not a separate marketing site. They should help people arrive from Google, understand the dish ranking, and continue into the app.

## Figma Page Flow

```mermaid
flowchart TD
  A["Mobile Home / Search"] --> B["Search Focused State"]
  B --> C["Canonical Dish Search Results"]
  C --> D["RestaurantDish Ranking Page"]
  D --> E["RestaurantDish Detail"]
  C --> P["Group Dish Match"]
  P --> E
  P --> L
  E --> F["Create Dish Review"]
  E --> G["Report Flow"]
  E --> H["Saved Items"]
  A --> I["Trending Dish Moment"]
  I --> D
  A --> J["Catalog Contribution"]
  C --> J
  J --> K["Contribution Submitted"]
  K --> E
  L["Restaurant Page"] --> E
  H --> E
  M["Public Canonical Dish SEO Page"] --> D
  N["Public Restaurant SEO Page"] --> L
  O["Public RestaurantDish SEO Page"] --> E
  F --> E
  G --> E
```

## Project Structure Recommendation

Frontend UI page design and backend ingestion are important enough to split into distinct workstreams, but they should not be bundled into one vague "frontend plus backend ingestion" project.

Critical take:

- UI mockups are a product/design workstream. Their risk is clarity: can users understand dish-first search, rankings, review creation, contribution, and reporting?
- Backend ingestion is a catalog/data engineering workstream. Its risk is correctness: can TasteApp accept messy user-created Restaurants, Locations, Canonical Dishes, Menu Items, RestaurantDishes, check-ins, reports, and reviews without corrupting ranking truth?
- The two workstreams must share contracts, but they move at different speeds and have different acceptance criteria.

Recommended Linear shape:

- Keep TST-26 inside the current MVP project as the IA/design foundation ticket.
- Create a separate project or project workstream for **MVP Product Experience** if the team wants multiple UI mockup, design-system, and prototype tickets.
- Create a separate project or project workstream for **Catalog Ingestion & Review Integrity** if ingestion, verification state, check-ins, reports, and moderation queues become more than a few issues.
- Do not create one combined project called "Frontend UI and Backend Ingestion." That couples visual design to data integrity in a way that will hide blockers.

The clean split is:

- **MVP Product Experience**: Figma screens, navigation, design system starter, mobile/web UI, user flows.
- **Catalog Ingestion & Review Integrity**: contribution flows, verification states, check-ins, reports, moderation queues, ranking-safe data rules.

## Terms To Avoid In UI Copy

- Avoid `CTA`; say primary action, button, or action.
- Avoid `RestaurantDish` in user-facing copy unless the screen is internal. Say "dish at this restaurant" or use the dish and restaurant names.
- Avoid "score breakdown" if it feels technical. Say "why people like it", "food highlights", or "review summary".
- Avoid generic "trending" unless it is backed by review, save, check-in, or order signals.
