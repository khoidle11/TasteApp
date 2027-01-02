# TST-98 area resolution and discovery

The public dish search returns verified Canonical Dishes. The ranking page posts one selected area and the Canonical Dish ID through the same-origin web route to `POST /v1/discovery/rankings`. Permission is optional. A granted device point gives a ten-mile circle. Denial or unavailability opens typed entry. Change area cancels pending searches and clears the previous selection.

The [provider comparison](tst-98-boundary-provider-comparison.md) informed the choice of Census TIGERweb for the US pilot. The API queries the 2020 ZCTA, incorporated place, census-designated place, county and state layers. It matches names case-insensitively, accepts a comma and state qualifier, and offers labeled choices for ambiguous names. Candidate IDs bind the layer and GEOID to the provider. A ZIP without a ZCTA reports missing coverage. State and place coverage follow the published layers. Names outside those layers may need a different area.

The API uses CENTLAT and CENTLON as the default Search Location. Missing centers require an explicit origin or another area. The API fetches one selected GeoJSON polygon or multipolygon per request and checks public Location points locally, including boundaries and excluding holes. Missing coordinates are excluded and flagged. Provider failures, invalid names, ambiguity, missing centers, missing ZIP coverage and valid empty results have distinct outcomes.

The optional map plots eligible Locations locally. Moving the distance origin changes approximate distances while preserving both named-area and radius membership. Choosing a numeric radius replaces that boundary with a circle centered on the Search Location. Membership uses unrounded miles. The Menu Item filter and membership precede ranking. Convenience sorts reviewed entries by distance and retains the Food Quality rank. Unreviewed entries follow the ranked list.

The [TST-96 policy](tst-96-food-quality-evaluation.md) uses the last eligible review per contributor for each active, verified RestaurantDish–Location pair. The API returns the actual average and count. The current UI displays one decimal place. TST-14 owns durable Emerging graduation. TST-38 owns browsing snapshots across refreshes.

The browser keeps coordinates in memory. Requests use JSON bodies and no-store responses. The Census requests carry geography names or IDs only. See the [privacy data map](../legal/privacy-data-map.md) and [ADR 0022](../adr/0022-ask-for-device-location-with-typed-fallback.md).

Run the API, contracts and web discovery tests and `pnpm run uat`. The provider tests use synthetic polygons. UAT exercises the built guest endpoint with disposable Postgres. Live coverage checks use public geography only.
