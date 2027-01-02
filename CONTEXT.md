# TasteApp

TasteApp is a dish-first food review product. Its language separates food concepts, restaurant-specific offerings, and non-food experience factors so recommendations can focus on what a user wants to eat.

## Language

**Canonical Dish**:
A reusable food concept that can be served by many restaurants, such as tonkotsu ramen, birria tacos, or tiramisu. Flavor variations alone do not create separate Canonical Dishes.
_Avoid_: Dish, generic dish, dish category

**Menu Item**:
A restaurant-specific version of a Canonical Dish that preserves its actual menu name, such as Spicy Tonkotsu Ramen linked to Tonkotsu Ramen. A Menu Item may be served at multiple Locations, each with its own availability, last-known price, and last-seen date. Inactive items retain their review history and are excluded from current rankings at that Location.
_Avoid_: Dish, offering

**RestaurantDish**:
The relationship between a Restaurant and a Menu Item that represents one restaurant's specific version of a Canonical Dish. Distinct Menu Items linked to the same Canonical Dish have independent reviews and rankings. The same RestaurantDish may be served at multiple Locations, with food-quality evidence attributed to the Location where the dish was served.
_Avoid_: Restaurant, dish, restaurant rating

**Restaurant**:
A food business that serves Menu Items at one or more Locations.
_Avoid_: Venue, place

**Claimed Restaurant**:
A Restaurant profile managed by an authorized business owner or representative. Claimed Restaurants may correct factual business, menu, or Location information but must not control Dish Rankings or suppress Dish Reviews.
_Avoid_: Business account, owner account

**Location**:
A physical place where a Restaurant serves food. A Location is identified by place name and location identity, usually including address, website, and maps link unless it is a Food Truck.
_Avoid_: Address, branch

**Food Truck**:
A mobile Restaurant or Location whose serving place can change and may not have a stable street address.
_Avoid_: Mobile restaurant, truck

**Canteen Location**:
A Location inside a shared food venue such as a mall, market, or food hall where the Restaurant may not have a standalone storefront.
_Avoid_: Mall restaurant, food court listing

**Geocoded Location**:
A Location with latitude and longitude coordinates resolved from its address or user input. Geocoded Locations support distance filters and Convenience Mode.
_Avoid_: Map pin, coordinates

**Search Location**:
The reference point for discovery distances. The center of the selected ZIP, city, county, state, or map area provides the default approximate distance origin. The user may adjust the point on a map. A device-location request is offered after choosing a Canonical Dish when no area is established. A granted device point defaults to a 10-mile radius centered on that point, which is also the distance origin. The Search Location can differ from the active geographic boundary and is not a stored Restaurant Location.
_Avoid_: User location, current location, address

**Chain Candidate**:
A verified Restaurant with at least two distinct verified Geocoded Locations at most 50 miles apart, measured before rounding and independently of the Search Location. Place pickers show one group with the nearest eligible Location first when distance is available. Dish Rankings retain separate entries and evidence per Location. Chain Candidates should be flagged for review or special handling because Menu Items, prices, availability, and food quality may vary by Location, but the chain should not be listed as duplicate Restaurants.
_Avoid_: Chain, franchise

**Dish Review**:
A review of a RestaurantDish at the Location where the reviewer ate it, focused on food-specific qualities. A Dish Review may be submitted while its catalog entry awaits verification and becomes eligible for ranking once that entry is verified, subject to Review Integrity decisions. Eligible Dish Reviews contribute even before individual review verification. A TasteApp User may review the same RestaurantDish at the same Location more than once. Only their most recently submitted eligible review contributes to that ranking. Editing preserves the original submission order. Removing a contributing review allows the next most recent eligible review to contribute. Legitimate reviews remain eligible and publicly anonymous after account deletion, with repeat contributions still attributed to the same anonymous contributor.
_Avoid_: Restaurant review, general review

**Trust Signal**:
Evidence that can increase confidence in a Dish Review or contributor, such as an attached photo, recent visit claim, review history, account age, location check-in, or community reports. Trust Signals are roadmap inputs, not MVP requirements for creating a Dish Review.
_Avoid_: Proof, verification

**Review Photo**:
An image attached to a Dish Review. Review Photos are a Phase 2 Trust Signal stored in object storage with metadata in the application database.
_Avoid_: Upload, image

**Verified Account**:
A user account with enough account-quality checks to reduce spam and coordinated abuse. Verified Accounts are a review-integrity tool, not proof that every Dish Review from the account is true.
_Avoid_: Verified reviewer, trusted user

**TasteApp User**:
The local product profile linked to an external authentication identity. TasteApp User owns reviews, saved items, profile gamification, moderation history, and contributor activity inside TasteApp.
_Avoid_: Clerk user, account

**Saved Item**:
A Canonical Dish, Restaurant, RestaurantDish, or other discoverable product object saved by a TasteApp User for later return. Saved Items are user-owned shortcuts, not ranking inputs.
_Avoid_: Favorite, bookmark

**Bounded Context**:
A coherent domain area with its own language, rules, and ownership boundary. TasteApp should use Bounded Contexts to keep review, discovery, moderation, identity, and monetization concerns from collapsing into one large application model.
_Avoid_: Module, folder

**Review Integrity**:
The product discipline of keeping Dish Reviews useful, food-specific, resistant to spam, and resistant to coordinated pile-ons. Review Integrity uses structured inputs, account quality, moderation, and abuse detection without letting Restaurants control criticism.
_Avoid_: Review moderation, anti-cancel-culture

**Coordinated Review Attack**:
A sudden cluster of low-quality or suspicious Dish Reviews aimed at harming or inflating a RestaurantDish, Restaurant, or Location for reasons unrelated to the food experience.
_Avoid_: Cancel culture, review bomb

**Contributor Badge**:
A profile-level recognition earned through useful or trustworthy activity, such as consistently helpful Dish Reviews, photos, reports, or verified location activity. Contributor Badges are a gamification idea for later, not an MVP ranking dependency.
_Avoid_: Achievement, trophy

**Food Crawl**:
A multi-stop food itinerary built around specific RestaurantDishes, such as a dumpling crawl or chicken sandwich crawl. Food Crawls are a later discovery feature that can combine rankings, distance, open hours, budget, and taste preferences.
_Avoid_: Tour, itinerary

**Core Ranking Truth**:
The basic Dish Ranking, Dish Reviews, and food-quality evidence that explain which RestaurantDishes are best. Core Ranking Truth should remain free so TasteApp can earn trust and grow its community.
_Avoid_: Premium ranking, hidden ranking

**Food Quality Signal**:
A rating or observation about the food itself. MVP Dish Reviews require taste, value, portion, temperature, and ingredient quality, each rated as a whole number from one to five.
_Avoid_: Rating, score

**Auxiliary Dish Quality**:
A dish-specific Food Quality Signal that applies only to certain kinds of food, such as crispiness for fried food, chew for noodles, melt for ice cream, or broth richness for soup. Auxiliary Dish Qualities should be prompted only when relevant to the Canonical Dish or Menu Item.
_Avoid_: Optional rating, extra quality

**Quality Taxonomy**:
The curated set of Food Quality Signals and Auxiliary Dish Qualities that TasteApp can prompt for a Canonical Dish or Menu Item. AI and trusted contributors may suggest taxonomy additions, but additions should be approved before becoming product prompts.
_Avoid_: Rating schema, review fields

**Repeat-Visit Signal**:
A Food Quality Signal that only becomes meaningful after a user has reviewed the same Restaurant, Location, RestaurantDish, or related Menu Item more than once. Consistency is the first expected Repeat-Visit Signal, but this area needs continued product brainstorming.
_Avoid_: Consistency rating, loyalty signal

**Experience Factor**:
An optional non-food signal such as service, ambiance, brand popularity, convenience, or general restaurant sentiment. Experience Factors can be turned on or off by users and should not dominate default dish rankings.
_Avoid_: Bias, auxiliary feature, vibe

**Dish Ranking**:
An ordered comparison of RestaurantDishes for a Canonical Dish among eligible entries in one active geographic boundary and matching current filters. Each eligible RestaurantDish and Location pairing is ranked independently using local review evidence. Changing eligibility recalculates ranks. Natural area input resolves ZIP, city, county, or state. A radius is centered on the Search Location and replaces the previous area.
_Avoid_: Restaurant ranking, overall ranking

**Food Quality Score**:
A numerical value used to rank food-quality evidence for a RestaurantDish at a Location. It accounts for the number of contributing Dish Reviews and can differ from the displayed Food Quality Average. The same evidence produces the same score across geographic areas. Its initial configurable policy adjusts the Food Quality Average toward a fixed reference as review count changes. The policy can be tuned as evidence grows.
_Avoid_: Restaurant score, convenience score

**Food Quality Average**:
The unadjusted average of contributing Food Quality evidence for a RestaurantDish at a Location, displayed with the contributing review count. It weights taste at 40% and value, portion, temperature and ingredient quality at 15% each. Its display scale and precision remain open. It is distinct from the Food Quality Score used for ranking.
_Avoid_: Confidence-adjusted average, ranking score

**Group Dish Match**:
A discovery flow where a TasteApp User selects two or more Canonical Dishes and TasteApp ranks Restaurants or Locations by how well they can satisfy all selected dishes. The MVP version is deterministic and algorithmic: it should favor balanced evidence across the selected dishes while exposing cases where one dish is much stronger or weaker than the others.
_Avoid_: Restaurant recommendation, group recommendation, AI recommendation

**Match Score**:
The combined result used by Group Dish Match. A Match Score should expose the per-dish evidence behind it, such as two reliable dishes or one excellent dish plus one Emerging dish, rather than hiding the tradeoff behind a vague overall restaurant rating.
_Avoid_: Restaurant score, overall score

**Partial Match**:
A Group Dish Match result where a Restaurant or Location has useful evidence for only some selected Canonical Dishes. Partial Matches may help users explore promising tradeoffs, but they should not be presented as full matches for a search that asks for every selected dish.
_Avoid_: Failed match, recommendation, fallback restaurant

**Emerging Ranking**:
A Dish Ranking entry with review evidence that has yet to graduate from its initial confidence-building period. Graduation requires sufficient distinct contributing reviewers relative to other eligible reviewed entries for its Canonical Dish across all geographic areas, and a minimum time since public listing. An established entry retains that status until its contributing review count reaches zero. Its confidence-building period restarts with the first new eligible review after that reset.
_Avoid_: Low-confidence ranking, new ranking

**Convenience Mode**:
An optional user-selected mode that ranks eligible reviewed RestaurantDishes by distance alone. A single Convenience switch is off by default. When enabled, it displays the Convenience rank with distance while retaining the Food Quality rank, Food Quality Average and contributing review count. Opening hours affect eligibility when filtered and do not determine the Convenience rank. A separate numerical Convenience score is deferred.
_Avoid_: Distance ranking, nearby mode

**User Submission**:
A Restaurant, Location, Canonical Dish, Menu Item, RestaurantDish, or Dish Review created by a user. User Submissions are accepted quickly but should not be treated as verified product truth by default.
_Avoid_: User data, crowd data

**Missing Place Suggestion**:
A lightweight suggestion that a Restaurant or Location may be missing from TasteApp. Missing Place Suggestions can be sent by signed-out visitors, but they are not catalog records until reviewed or converted through a Catalog Contribution or seeding workflow.
_Avoid_: Anonymous submission, catalog record

**Catalog Contribution**:
A user-facing flow for creating or correcting Restaurants, Locations, Canonical Dishes, Menu Items, or RestaurantDishes. Catalog Contributions create User Submissions and should remain lighter-weight than moderator review workflows.
_Avoid_: Admin edit, data entry

**Verification State**:
The trust state of a User Submission, such as unverified, AI-suggested, verified, rejected, or merged.
_Avoid_: Status, moderation status

**Merge Candidate**:
A possible duplicate or near-duplicate record that may represent the same real-world Restaurant, Location, Canonical Dish, Menu Item, or RestaurantDish.
_Avoid_: Duplicate, match

**AI Verification Assist**:
An AI-supported suggestion that helps identify likely duplicates, canonical naming, misspellings, suspicious submissions, or missing context. AI Verification Assist informs human or system decisions but does not make user-submitted data verified by itself.
_Avoid_: AI verification, auto-verification

**Submission Nudge**:
A lightweight user-facing suggestion shown while a user creates or suggests catalog data, such as "Did you mean tonkotsu ramen?". Submission Nudges help prevent duplicates or route Missing Place Suggestions without exposing internal verification confidence, merge queues, or moderation decisions.
_Avoid_: AI warning, verification prompt

**Report**:
A user-submitted signal that a Dish Review, Restaurant, Location, Canonical Dish, Menu Item, or RestaurantDish may be incorrect, harmful, duplicate, or low quality. Reports feed moderation and Review Integrity workflows but are not moderation decisions by themselves.
_Avoid_: Flag, complaint
