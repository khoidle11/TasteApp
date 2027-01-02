# MVP privacy data map

Status is an engineering inventory for counsel review. Retention periods and rights processes below require approval. This document does not establish a production retention policy.

## Inventory

| Surface                                      | Data and storage                                                                                                                                                        | Recipient                                                     | Retention and deletion or export                                                                                                                                                           |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Account authentication                       | Clerk subject and optional email in `external_auth_identities`; local display name and primary email in `tasteapp_users`                                                | Clerk for authentication; API and Postgres for local identity | Account lifetime and provider retention need approval. Map both identities for export. Local identity rows cascade on user deletion in the schema. End-to-end deletion remains unverified. |
| Catalog contributions                        | Submitter ID, names, handles, verification state and submission fingerprint in `restaurants`; submitter ID, address, coordinates, links and service area in `locations` | API and Postgres                                              | Retention of rejected submissions and fingerprints is undecided. Submitter references become null on user deletion; public catalog content needs a separate retention decision.            |
| Search location                              | Typed location query sent to Google geocoding when configured; normalized query, label, coordinates and optional provider place ID stored in `geocoding_cache_entries`  | Google Maps Platform and Postgres                             | Cache has timestamps but no expiry in the schema. Set an approved retention period and assess provider storage terms. A query may identify a home address.                                 |
| Device location                              | Search Location may come from device permission; distinguish this from a stored restaurant Location                                                                     | Client and API when sent for distance calculation             | Confirm actual permission and request persistence before launch. Device permission must remain revocable.                                                                                  |
| Operational logs                             | API event name, request ID, status, duration and timestamp in process output                                                                                            | Hosting/log processor to be confirmed                         | No raw query or token fields in the event adapter. Confirm platform log retention and access.                                                                                              |
| Reviews, saved items, reports and moderation | Planned user-owned reviews, ratings, text, saved targets, report reasons and moderation decisions                                                                       | Future API and storage                                        | Not represented in the current Prisma schema. Decide deletion, export, and moderation evidence retention before enabling.                                                                  |
| Analytics                                    | Planned search, ranking, review, save and report events                                                                                                                 | Processor and export destination to be confirmed              | Define allowlisted fields, identifiers and retention before enabling. Avoid raw location queries.                                                                                          |
| Review Photos                                | Phase 2 image object and metadata, ownership and moderation state                                                                                                       | Object storage and moderation processor to be selected        | Define deletion of objects and derived copies, export and takedown before uploads.                                                                                                         |

## Location and abuse prevention

The planned TST-28 Dish Ranking UX offers device location first after dish selection when no area is established, falling back to natural ZIP, city, county, or state input if unavailable or denied. The center of a selected geographic area provides approximate distances with optional map adjustment. TST-98 owns the device-point-to-area and distance-origin behavior. The ranking page sends a typed area or granted point and optional map origin in a private JSON POST to the web server and API. Coordinates stay in memory until the selection is cleared or the page is closed. The ranking path bypasses the persistent geocoding cache. TIGERweb receives only the typed geography name or geographic ID. The application computes membership and distance locally. The existing public catalog follows the separate rules below.

- The public catalog API accepts typed `searchQuery` or device `searchLatitude` and `searchLongitude` in GET URLs. Check ingress, proxy and hosting logs for URL capture before rollout. The API event adapter omits the URL. Keep device coordinates session-only under [ADR 0022](../adr/0022-ask-for-device-location-with-typed-fallback.md). The current distance calculation uses them in memory and bypasses the geocoding cache.
- On a typed cache miss, the API sends a normalized query to the configured provider and stores successful results. The cache has no TasteApp User key, so account deletion cannot automatically identify these rows. Decide how to handle retention and rights requests for them.
- The catalog submission rate limiter holds Clerk provider subjects and request times in API process memory. The request window limits counts, but keys remain until the process exits. Include this store in retention review.

## Policy and launch follow-up

- Legal entity, contact, effective date, jurisdictions and rights-request process remain open in the privacy policy scaffold.
- Confirm Clerk, Google and hosting processor terms and subprocessors with counsel. Record retention limits and transfer locations.
- Before production account flows, establish and verify account export and deletion across provider identities, local data, backups and retained public contributions.
- Before location launch, decide whether to retain search queries, validate cache retention against provider terms and implement expiry if required.
- Before analytics or uploads, approve data minimization, retention and deletion procedures. Track these gaps as launch follow-ups with owners.

[TST-56](https://linear.app/khoile11/issue/TST-56) tracks counsel review and [TST-22](https://linear.app/khoile11/issue/TST-22) covers product analytics. Separate engineering follow-ups are still needed for account export and deletion, geocoding cache expiry and platform log controls.

## Evidence

- `apps/api/src/http.ts` parses location parameters and keys the submission limiter. `apps/api/src/location-discovery.ts` and `apps/api/src/prisma-location-discovery-repository.ts` distinguish device input from cached typed results.

- `prisma/schema.prisma` defines the current account, catalog and geocoding cache fields and deletion relations. The cache also permits a provider payload; confirm its contents and minimization before use.
- `apps/api/src/clerk-auth.ts` reads identity claims from verified tokens.
- `apps/api/src/google-geocoding-provider.ts` sends the search address to Google when configured.
- `apps/api/src/events.ts` emits operational events without request bodies or query text.
- `docs/legal/privacy-policy.md` remains a draft pending counsel review. Planned surfaces above are not evidence of live collection.
