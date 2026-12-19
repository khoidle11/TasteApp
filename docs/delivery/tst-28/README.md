# Mobile dish discovery handoff

Launch [the local preview server](../../../apps/web/test/showcase.md). Open `/test/discovery.html?scene=search` and replace the scene value with any frame name below. The [Figma handoff page](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-2&p=f) contains twelve 390 × 844 design frames. Each PNG captures the matching interactive web state at full scroll height. Layouts and illustrative content may differ.

| Web scene                      | Figma                                                                                                 | What to test                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [search](search.png)           | [01 Search](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-3)            | Choose a matching dish before setting an area.                                            |
| [missing](missing.png)         | [02 Missing dish](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-41)     | Preview a signed-out suggestion with a name and optional description.                     |
| [area](area.png)               | [03 Area](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-59)             | Choose a ZIP, county or radius. Change area and return to ZIP to restore the last choice. |
| [quality](quality.png)         | [04 Food Quality](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-78)     | Compare Emerging, established and unreviewed items.                                       |
| [origin](origin.png)           | [05 Distance origin](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-107) | Request Convenience without a distance origin.                                            |
| [convenience](convenience.png) | [06 Convenience](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-128)     | Compare distance order with food ranks. Unavailable distances follow measured entries.    |
| [map](map.png)                 | [09 Map](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-210)             | Pan horizontally or use the pan button.                                                   |
| [changed](changed.png)         | [10 Area changed](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-235)    | Confirm old list results persist until Search this area.                                  |
| [filters](filters.png)         | [07 Filters](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-157)         | Inspect reranking after applying dietary and Open now filters.                            |
| [filtered](filtered.png)       | [08 No matches](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-184)      | Clear filters while retaining the area and mode.                                          |
| [empty](empty.png)             | [11 Empty area](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-260)      | Change area or preview a missing place with location details.                             |
| [signin](signin.png)           | [12 Sign in](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9/TasteApp-MVP?node-id=14-279)         | Simulate sign-in, then explicitly choose Save or Review on the same item.                 |

All examples use local fixtures. Food Quality uses a supplied illustrative ordering, with no TST-96 scoring formula. ZIPs, distances, eligibility, availability, account and submission responses are examples. No geolocation, map provider, authentication, persistence or API requests are connected. State lasts until reload. The illustration shares the [TST-52 review asset](../../../apps/web/test/ramen.md).

## Map decision

Keep the list as the default and the two-viewport schematic map in the prototype only. Chrome mobile emulation verified the refresh interaction. Real participant testing remains necessary before committing to map inclusion. Compare list and map with the same search tasks, recording successful area changes, premature assumptions that the list refreshed, accidental pans, time to a suitable result and accessibility obstacles. Revisit inclusion after reviewing those observations.
