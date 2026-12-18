# API guidance

- Keep domain behavior in application services. Keep database access in repository adapters.
- Preserve authentication, visibility and data boundaries. Check both allowed and denied cases.
- Add behavior tests under test/. Use the disposable UAT workflow documented in docs/delivery/workflow.md for database acceptance checks.
