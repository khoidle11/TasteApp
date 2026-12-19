# Mobile dish discovery handoff

Launch [the local preview server](../../../apps/web/test/showcase.md). Open `/test/discovery.html?scene=search` and replace the scene value with any frame name below. These 390 CSS pixel wide Chrome exports can be placed in Figma as reference images. They are flat captures, with live interactions in the web prototype. The Starter MCP quota prevented writing native frames to the [design file](https://www.figma.com/design/J7SYvNXrXO1nUoWpg5W4E9).

| Frame                          | What to test                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| [search](search.png)           | Choose a matching dish before setting an area.                                            |
| [missing](missing.png)         | Preview a signed-out suggestion with a name and optional description.                     |
| [area](area.png)               | Choose a ZIP, county or radius. Change area and return to ZIP to restore the last choice. |
| [quality](quality.png)         | Compare Emerging, established and unreviewed items.                                       |
| [origin](origin.png)           | Request Convenience without a distance origin.                                            |
| [convenience](convenience.png) | Compare distance order with food ranks. Unavailable distances follow measured entries.    |
| [map](map.png)                 | Pan horizontally or use the pan button.                                                   |
| [changed](changed.png)         | Confirm old list results persist until Search this area.                                  |
| [filters](filters.png)         | Inspect reranking after applying dietary and Open now filters.                            |
| [filtered](filtered.png)       | Clear filters while retaining the area and mode.                                          |
| [empty](empty.png)             | Change area or preview a missing place with location details.                             |
| [signin](signin.png)           | Simulate sign-in, then explicitly choose Save or Review on the same item.                 |

All examples use local fixtures. Food Quality uses a supplied illustrative ordering, with no TST-96 scoring formula. ZIPs, distances, eligibility, availability, account and submission responses are examples. No geolocation, map provider, authentication, persistence or API requests are connected. State lasts until reload. The illustration shares the [TST-52 review asset](../../../apps/web/test/ramen.md).

## Map decision

Keep the list as the default and the two-viewport schematic map in the prototype only. Chrome mobile emulation verified the refresh interaction. Real participant testing remains necessary before committing to map inclusion. Compare list and map with the same search tasks, recording successful area changes, premature assumptions that the list refreshed, accidental pans, time to a suitable result and accessibility obstacles. Revisit inclusion after reviewing those observations.
