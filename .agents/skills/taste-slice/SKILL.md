---
name: taste-slice
description: Plan or review one TasteApp outcome from Linear through a failing test, implementation, acceptance and PR evidence. Use for planning, TDD, issue triage and PR review.
---

# One outcome per slice

Read AGENTS.md, CONTEXT.md, the issue, its relations and applicable ADRs. Use TasteApp Phase 1 MVP for delivery, product behavior and backend. Use TasteApp MVP Frontend Experience for interaction and design. Search both projects before creating anything. Preserve original owners, milestones, statuses and blocking relations. Trigger labels starting with ! can cause external actions. Do not add them automatically.

1. Pick one actor, action and observable result. State what must stay true, the smallest negative case and what is deliberately excluded. Use one primary TST issue and one writer. Check for an existing branch and PR. A dependency must prevent demonstrating the outcome. Otherwise relate the issues.
2. Give a new ticket its actual project, milestone, outcome, test-first example, acceptance checklist, blockers, excluded work and recovery. Split independent outcomes into separate tickets. Never queue all data work ahead of all UI work.
3. Start with one failing test at the public interface. Save the observed failure, implement just enough to pass it and refactor while green. Repeat for the next example. A missing dependency is not evidence that the test caught the behavior. For non-code changes use a repeatable before and after check.
4. Run focused tests and the repository gate. Use synthetic data for database changes and a real interaction check for UI. Record missing coverage. Do not mark a ticket done on draft creation, test success or a stale revision.
5. Include the TST ID, full Linear link, non-closing reference, tests, latest commit and rollback in the PR. Record acceptance evidence only where authorized. On a new push reassess the diff and prior evidence. Link follow-up work separately.

## Example

For a diner opening the second RestaurantDish, start with two distinct fixtures. The second result must open its own evidence, an unknown ID must show a missing state and no illustration may imply an actual review. Connect existing TST-15, TST-38 and TST-39. Check the underlying TST-11, TST-13 and TST-14 dependencies before promising real rankings. Keep an illustrative preview explicit.

## Human decisions

Always stop for any proposed new Bounded Context, ownership split or possible shared library, even a helper used by two clients. Describe both consumers, which rule must change together, the cost of waiting, and how to undo the split. Preserve local code until the decision is made. Also stop for changes to ranking, verification, pricing, privacy, permissions, irreversible data, releases or external commitments. Use the decision format in docs/delivery/pr-review-loop.md.
