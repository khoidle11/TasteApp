# Delivery Workflow

## Repository

- Canonical host: GitHub, `khoidle11/TasteApp`.
- Default branch: `main`.
- Delivery model: pull-request based work from short-lived feature branches.

## Branch Protection

Configure `main` in GitHub branch rulesets or branch protection with:

- Require a pull request before merging.
- Require at least one approving review before merge once more than one regular contributor is active.
- Require branches to be up to date before merging.
- Require status checks to pass before merging.
- Block force pushes and branch deletion.
- Require conversation resolution before merging.

## Required Status Checks

The required GitHub Actions check for `main` is:

- `Install, lint, typecheck, test, and build`

After a frozen install, CI runs `pnpm run uat`. Use the same gate locally with Bash, Node 24, pnpm 9.15.4 and Docker. Each run creates one disposable Postgres 16 container with a random loopback port, generated password and temporary data volume in memory. It overrides the database URLs, disables live Clerk and Google credentials for this run, generates Prisma Client and applies all migrations. It runs formatting, lint, type checks, tests including the project diagnostics, and builds. It then exercises the API integration tests and starts the built HTTP handler on a random loopback port with three synthetic Restaurant and Location pairs. The final assertions cover verified visibility, distance, invalid input and guest access. No real user account is needed.

API and contracts tests include V8 coverage for all TypeScript files under their
respective `src/` directories. Based on the initial unit-test baseline, the API
requires 75% lines and statements, 60% branches, and 70% functions. Contracts
require 95% lines, statements, and functions, and 90% branches. The normal
workspace test command enforces these floors. Review coverage on new behavior
and raise the floors as tests improve. Keep Vitest and its coverage provider
on the same version. Web and mobile use their existing behavior tests while
browser and native coverage mature.

Each agent needs its own checkout for build output. Share the Docker engine. Do not start the persistent Compose services for UAT. Normal exit and handled failures remove the container. After a host crash, inspect `docker ps --filter label=tasteapp.uat=true` and confirm ownership before removing a stranded run. Use a trusted clean checkout without local environment files. The shell and application tasks run on the host. A temporary loopback frontend validates the built catalog contract and renders guest results and invalid input. A fake geocoder exercises the real Prisma cache. These checks do not cover browser interaction, native builds, hosted infrastructure or real provider login. See [agent review](agent-loop.md).

## Linear merge review

Configure the GitHub Actions repository secret `LINEAR_API_KEY` with a dedicated Linear personal API key limited to TST reads and comments. Disable automatic completion on merge in the Linear GitHub integration before enabling this flow. Already completed, canceled, duplicate and archived issues are left alone. Protect main and review workflow and test changes as trusted code.

For a complete change, put the full issue URL and a separate standalone `Verify TST-123` line in the PR body. Use a separate line per ticket. The existing Fixes, Closes and Resolves forms also request verification but can trigger native completion. Use `Refs TST-123` or `Related to TST-123` alone for partial work. Partial links take precedence and a lone title ID is treated as partial when no body directive matches.

In Linear, use one `## Acceptance criteria` heading with one bullet per observable outcome. In [catalog UAT](../../tools/uat/catalog.mjs), wrap the corresponding assertions in `await prove("TST-123", ["Exact bullet text."], async () => { ... })`. Copy the text without bullet or checkbox. Review that the test actually demonstrates the outcome. A checkbox or a passing unrelated test cannot prove it.

On a main push the separate review job looks up the unique PR merged at that SHA. Without a ticket it verifies read access to the TST workflow states and makes no changes. A passing run with explicit completion scope and exact evidence for every bullet produces a Done recommendation. Partial scope, failed checks, changed criteria or missing evidence produce a QA Testing recommendation with the outstanding outcomes. CI only comments. Reviewers apply status changes manually because an unconditional update could overwrite a concurrent completion or cancellation. QA should record the observed outcome and close manually or add the missing test in a follow-up PR. Rerun the workflow after a transient failure. The job looks for an existing comment for the same SHA among 50 comments. Missing credentials or rejected API calls fail the review job independently of the build.

## Security And Dependency Guardrails

TasteApp starts security and dependency scanning as low-noise advisory guardrails.
The goal is to catch risky packages, leaked secrets, and suspicious dependency
changes early without turning every early PR into a security-firefighting
exercise.

Dependabot covers npm/pnpm workspace dependencies and GitHub Actions
dependencies. Patch and minor npm updates are grouped into a weekly PR, GitHub
Actions updates are grouped separately, and major version updates remain
separate PRs because they are more likely to require human review.

The `Dependency Review` workflow runs on pull requests and fails visibly when a
PR introduces high or critical dependency vulnerabilities in runtime or
development dependencies. It is intentionally not a required status check yet.
Treat failures as actionable review signals, but keep merge blocking limited to
the required CI check until the scanner has proven reliable for this repo.

Repository settings should enable GitHub secret scanning and push protection
where available. Server-only secrets belong behind backend-owned boundaries and
must not be committed to the repo, placed in client app environment files, or
exposed through web/mobile bundles. Secret scanning alerts should be investigated
as credential incidents even when the matching secret is later rotated.

The advisory CodeQL workflow scans JavaScript and TypeScript on pull requests,
main pushes, and weekly. Review findings for reproducible vulnerabilities and
triage false positives before considering a required status check.

Production deployment is deferred until a real rollout target and recovery plan
exist. There is no manual deployment placeholder or production migration job.

## Deferred Workflows

TasteApp should add deployment and release workflows only when the matching
product or infrastructure surface exists:

- Production deploys should be added after the first real hosting target is
  chosen. While infrastructure is young, production promotion
  should stay manually triggered from `main` after CI has passed.
- Web preview deploys should wait for real `apps/web` pages and a chosen hosting
  target. Preview deploys must not use production secrets or apply production
  database migrations.
- Mobile EAS builds should wait until the Expo app has enough product surface to
  justify recurring iOS and Android build cost.
- Optional Prisma drift checking belongs outside the baseline CI check unless
  schema and migration drift becomes a repeated risk.
- Release tagging and changelog automation should wait until TasteApp has real
  deployable releases.

Automatic production deploys can cost money whenever they build or run paid
hosting, database, build-minute, preview, or observability resources. The first
production workflow should therefore be manual by default, then reconsider
automatic deploys once cost and rollback behavior are understood.

## Database Migrations

TasteApp uses code-first Prisma migrations. New migrations are created locally with `prisma migrate dev --name <name>` and committed for review with the Prisma schema changes.

CI verifies committed migrations against a disposable PostgreSQL database before tests run, then runs the narrow API database integration tests against that migrated schema. CD applies committed migrations with `prisma migrate deploy` before application rollout. Normal CI/CD workflows must not run destructive or interactive Prisma commands such as `prisma migrate dev`, `prisma migrate reset`, or `prisma studio`.

## Local Setup

1. Install Node.js 24 LTS or newer.
2. Enable Corepack: `corepack enable`.
3. Install dependencies: `pnpm install`.
4. Start Docker and run `pnpm run uat`. For the workspace checks alone run `pnpm run check`.

## Local App Commands

- Start local PostgreSQL services: `docker compose up -d`.
- Stop local PostgreSQL services: `docker compose down`.
- Start the API shell: `pnpm --filter @tasteapp/api dev`.
- Start the web shell: `pnpm --filter @tasteapp/web dev`.
- Start the mobile shell: `pnpm --filter @tasteapp/mobile dev`.

Connection string examples live in `.env.example`.
