# Attribute Dish Reviews and Rankings to Locations

One RestaurantDish identity represents a distinct Menu Item linked to one Canonical Dish. It may be served at multiple Locations of its Restaurant, and each association carries its own operational facts, including availability, last-known price and last-seen date. Restaurant-level Menu Items can be submitted without a known Location, with an explicit serving Location required for a review or ranking.

Each Dish Review belongs to the RestaurantDish and the Location where the reviewer ate it. Each eligible RestaurantDish and Location pairing earns its own Food Quality score, review count and rank within the selected area. This preserves a shared menu identity across Locations while keeping evidence local, so excellent reviews and availability at one Location do not transfer to another. Inactive associations preserve their historical reviews and leave current rankings.

This extends [ADR 0001](0001-rank-restaurant-dishes-not-restaurants.md) and [ADR 0011](0011-defer-menu-item-version-history.md). TST-11 establishes the association, TST-12 records the review attribution, and TST-96 validates the ranking formula using that evidence.

Separate each contributor's Location fact proposal from the published serving association. Competing reports can coexist, and a contributor can revise their own proposal. Trusted verification in TST-82 selects which facts become public. The stable RestaurantDish and Location pairing persists independently of these proposals.
