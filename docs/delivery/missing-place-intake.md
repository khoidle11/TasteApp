# Missing Place Suggestion intake

Set `TASTEAPP_MISSING_PLACE_ENABLED=true` on both web and API to enable the web form and intake. The web server uses `TASTEAPP_API_URL` to reach the API, defaulting to the local development API.

Suggestions are stored separately as pending records. An authorized operator can review the name and links in the private intake store, then create a catalog record through the existing trusted seed or admin process after checking the facts. Intake does not create catalog records. Define the operator's review and retention procedure before enabling the flag.

The initial limiter is process-local and keys on the API socket peer. Requests relayed by the web server share its limit. Multiple API replicas have independent limits. Before public rollout, configure trusted ingress and a shared limiter with a verified client identity if per-visitor limits are needed. Never trust arbitrary forwarded headers.
