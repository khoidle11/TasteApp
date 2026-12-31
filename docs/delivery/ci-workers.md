# CI review workers

The TasteApp review workflow runs engineering, CTO and UX reviews on eligible
same-repository pull requests targeting main. It also runs when CI finishes,
so a failed check can be considered for a bounded repair. The weekly local
workers can remain as a fallback. No worker approves or merges a PR.

## Setup

1. Add the repository Actions secret `OPENAI_API_KEY` for Codex API usage.
2. Add `TASTE_REPAIR_TOKEN` for a dedicated GitHub App installation token or
   fine-grained token with contents read/write, pull requests read, checks read
   and Actions read on this repository. The token
   must be allowed to update eligible branches and trigger new CI runs. A
   workflow's built-in GITHUB_TOKEN generally does not trigger new workflows
   when it pushes commits. Use a short-lived credential where possible and
   rotate it according to your security practices.
   If using an App bot, set the repository variable `TASTE_REPAIR_BOT` to
   its exact GitHub bot login so Codex Action can accept its follow-up runs.
3. Review and merge this workflow manually. GitHub only runs the target
   workflow from the trusted base after adoption. Actions must be enabled.

Without the repair token, reviews can still be posted when the API key is
configured. Missing credentials, incomplete evidence, stale heads and failed
verification prevent repairs. Forks, drafts and other authors are excluded.
GitHub may withhold events for conflicting PRs.

## Boundaries

The target workflow checks out only its trusted workflow revision for review
and publishing. PR patches are retrieved as data. Codex runs read-only and
cannot publish. The selection job uses the existing bounded repair policy for
a dry run. At most one proposal is selected per run, in engineering, CTO, UX
order. The verification job uses a separate disposable GitHub-hosted runner
without repository secrets, checks out the candidate, runs synthetic UAT
before and after the exact replacement, and requires a failing baseline and
a passing repaired run. A baseline failure may be environmental, so inspect
the UAT logs before relying on the diagnosis.

The publisher rechecks the current head and repeats the bounded dry run before
committing using the repair token. Existing eligibility, protected paths,
two-commit budget and repeated-symptom checks still apply. The expected head
is checked atomically by GitHub. Fresh CI is required after a commit. Human
decisions about visual changes, identity, ranking, schema and new ownership
boundaries remain pending. Review summaries are advisory and are updated per
head. Disable the workflow or remove the repair token to stop commits.
