import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, forbidden } from "./check-client-secrets.mjs";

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

test("checks public assignments in root and client env files without reporting values", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "client-config-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "apps/web"), { recursive: true });
  await writeFile(
    join(root, ".env.example"),
    "DATABASE_URL=server\nNEXT_PUBLIC_DATABASE_URL=private\n"
  );
  await writeFile(
    join(root, "apps/web/.env.local"),
    "export EXPO_PUBLIC_CLERK_SECRET_KEY=private\nNEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=public\n"
  );
  assert.deepEqual((await check(root)).sort(), [
    join(root, ".env.example") + ": NEXT_PUBLIC_DATABASE_URL",
    join(root, "apps/web/.env.local") + ": EXPO_PUBLIC_CLERK_SECRET_KEY"
  ]);
});
