import { test } from "node:test";
import { strict as assert } from "node:assert";
import { forbidden } from "./check-client-secrets.mjs";

test("detects server-only names including public-prefixed names", () => {
  for (const name of [
    "CLERK_SECRET_KEY",
    "EXPO_PUBLIC_DATABASE_URL",
    "NEXT_PUBLIC_OPENAI_API_KEY",
    "STRIPE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY"
  ]) {
    assert.match(name, new RegExp(forbidden.source));
  }
});
test("allows public client configuration", () => {
  for (const name of [
    "EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    "EXPO_PUBLIC_TASTEAPP_API_URL"
  ]) {
    assert.doesNotMatch(name, new RegExp(forbidden.source));
  }
});
