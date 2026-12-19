# Ask for device location with typed fallback

**Status:** Superseded for MVP Dish Ranking UX by [TST-28](https://linear.app/khoile11/issue/TST-28) and [TST-98](https://linear.app/khoile11/issue/TST-98). Natural area input accepts ZIP, city, county, or state. ZIP and city use their geographic centers. Precise location selection is available through map interaction only, with map inclusion still subject to TST-28 testing. The following text preserves the earlier device-permission decision and remains context for the existing catalog API.

TasteApp will ask for device location permission in MVP when distance labels or distance filters need a Search Location, while offering typed search location fallback when permission is declined or unavailable. This is a deliberate privacy and product tradeoff: device location makes nearby dish discovery useful with less friction, but typed fallback keeps list-first browsing available without forcing precise location sharing or making map-heavy UI part of the MVP.

The product principle is: ask GPS for convenience, provide typed fallback for consent, keep device coordinates session-only, and keep distance subordinate to food-quality rank. TasteApp should borrow the useful part of maps without becoming a map app.
