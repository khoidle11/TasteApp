# Agent skill repository bundle

This directory is a checked-in, read-only snapshot of skill repositories available to TasteApp agents during code review and implementation. The snapshots were copied from `/Users/Khoi/Documents` and intentionally exclude each source repository's `.git` directory and generated dependency/build directories.

## Sources

| Local bundle | Source repository | Snapshot commit |
| --- | --- | --- |
| `agent-skills` | https://github.com/vercel-labs/agent-skills | `18e8440` |
| `design-skills` | https://github.com/MengTo/Skills | `d78598e` |
| `next-skills` | https://github.com/vercel-labs/next-skills | `c522619` |
| `pm-claude-skills` | https://github.com/mohitagw15856/pm-claude-skills | `fde8f72d3` |
| `react-native-skills` | https://github.com/gigs-slc/react-native-skills | `becef4d` |
| `skills` | https://github.com/mattpocock/skills | `61703f8` |

## Agent usage

- Search these snapshots for relevant `SKILL.md`, `REFERENCE.md`, `AGENTS.md`, or `CLAUDE.md` files before starting frontend review work.
- Treat the snapshots as reference material; do not modify them as part of a product change.
- If a skill is useful, cite its path in the task notes and follow the skill's instructions in addition to TasteApp's `AGENTS.md`.
- Refresh the bundle deliberately from the source repositories and update this table when its contents change.
