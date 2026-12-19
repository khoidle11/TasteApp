# Use list-first location UX for MVP

TasteApp will make the MVP location experience list-first with distance labels rather than map-first. Locations should store latitude and longitude, geocoding results should be cached to control API cost, and the primary result view is a compact paginated list. [TST-28](https://linear.app/khoile11/issue/TST-28) reopened the earlier assumption that a map is deferred and requires prototype testing before final MVP inclusion. A map is the way to select a precise Search Location.
