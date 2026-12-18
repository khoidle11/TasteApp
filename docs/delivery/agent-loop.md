# How a change earns trust

This is an operating guide. The PR workflow runs verification. The planning, repair and independent review roles below are instructions for authorized agents. No scheduler, merge bot or production credential is installed by this guide.

| Decision                                                                      | Agent responsibility                                                                            | Human decision                                           |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Routine correction with agreed behavior                                       | Reproduce, test, patch, verify, prepare a review at the current commit                          | Resolve conflicting acceptance criteria                  |
| Verified visibility, rankings, Emerging threshold, owner rights or moderation | Simulate honest, sparse and abusive cases. Describe who benefits and loses                      | Founder approves policy or changes to public claims      |
| Location, identity, analytics, licensing or retention                         | Use synthetic examples. Document collected fields, deletion path and purpose                    | Owner approves new data collection and vendor use        |
| Schema, auth, new dependency, workflow or rule                                | Show old and new behavior, smallest permissions, migration or rollback path and false positives | Maintainer approves the trust or compatibility change    |
| Public copy, spend, credentials, release, production data or incident         | Prepare a draft and recovery steps. Preserve sanitized evidence                                 | Authorized human owns external commitments and promotion |

## One writer per issue

Use the issue and base branch as the work key. Check for an existing PR first. A new commit invalidates review evidence. Run a fresh reviewer with the issue, base diff, acceptance cases and check results. Never let a PR choose its own required checks or grant credentials. Keep untrusted PRs on ephemeral hosted runners. Docker creates a temporary database, it does not sandbox repository code. The writer gets two targeted repair attempts, then returns the failing example and the decision needed. Do not retry a flaky test until it happens to pass.

For a recurring problem, start with one regression test for the user impact. If a structural pattern is reliably recognizable, propose a separate standards PR. Record the incident, counterexample and reviewer. Trial new checks on existing code, count false positives and remove noisy checks by review. No agent can silently relax a rule, revise its own permission policy or treat an earlier approval as current.

## Adding a diagnostic

Use a behavior test for rules like “both records must be verified”. Use an analyzer for visible code patterns like “Prisma stays in the adapter”. ESLint supplies syntax, scope and file locations. The local helper in [index.mjs](../../tools/standards/index.mjs) supplies a consistent diagnostic. It does not evaluate arbitrary runtime values.

1. Add a negative and positive case to [rules.test.mjs](../../tools/standards/rules.test.mjs) using the real workspace path. Run `pnpm test:standards` and observe the failure.
2. Register a stable TASTE number, a reason, a safe correction and a visitor via `standard`. Enable the rule in the smallest appropriate file set in [eslint.config.js](../../eslint.config.js). Include aliases and exceptions in the tests. Never autofix changes that affect authorization, evidence or logs.
3. Run the rule tests, lint and UAT. Include the diagnostic and expected clean example in review. Turbo lint considers the config and rule files as inputs.

TASTE001 catches direct console and standard-stream usage in API source outside the event adapter. TASTE002 catches direct Prisma client imports outside repository adapters. Neither proves confidentiality or follows every indirect import. Review the adapter diff and verify behavior too.

## Operational signals

API output uses fixed event names, time, level and service. Each HTTP response gets a server-generated request ID to correlate failures, status and elapsed time through response preparation. It does not measure network delivery. No raw URLs, bodies, credentials, coordinates or exception objects belong in these records. Do not use request IDs as metric labels.

Start with local JSON output. For a pilot, count completion events by status, graph p95 duration, count geocoding fallbacks separately even for 200 responses and check a synthetic request after release. Restrict access and agree retention before collecting logs. Test the collector with canaries and reject unexpected fields. Set alert thresholds after measuring normal traffic. Count failures from completion events once, use named errors to investigate. Add a trace exporter when following requests across processes becomes necessary. Keep product analytics separately consented.
