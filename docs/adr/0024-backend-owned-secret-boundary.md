# 0024. Backend-owned secret boundary

## Status

Accepted.

## Decision

Mobile and web clients render UI and may hold public configuration and user-scoped session tokens. `apps/api` owns private credentials and business authority. Clients must not contain database URLs, Clerk secret keys, provider API keys, payment secrets, or administrative/service-role credentials. Public Clerk publishable keys, public analytics identifiers, and non-secret API URLs are permitted. Public environment variable prefixes publish values to client bundles; they do not protect them.

Privileged integrations (including AI, payments, email, moderation, storage signing, and ingestion) must go through an authenticated, authorized API endpoint and an application service. The API validates inputs, enforces ownership and permissions, calls the provider with server-only configuration, and returns only the minimum result. Never log credentials or user session tokens. Provider credentials belong in the server's secret management system, not client configuration or source control.

## Guardrail and audit

`pnpm run check:client-secrets` rejects selected server-only credential names in mobile and web source and in public-prefixed assignments in root and client `.env` files, including examples. The check reports variable names without their values. It is intentionally a narrow name-based check: it cannot detect every secret, aliases, runtime values, or direct provider calls. Review dependencies, bundles, configuration, and provider access when adding integrations.

At this decision, mobile reads `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` and `EXPO_PUBLIC_TASTEAPP_API_URL`; the API reads `CLERK_SECRET_KEY`. The web/mobile source audit found no known private credential names. This does not prove deployed environment values or bundles are free of secrets.
