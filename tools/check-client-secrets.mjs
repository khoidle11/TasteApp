import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

// This is a name-based guardrail, not a secret scanner or an authorization boundary.
export const forbidden =
  /\b(?:[A-Z0-9]+_)*(?:CLERK_SECRET_KEY|(?:TEST_)?DATABASE_URL|OPENAI_API_KEY|STRIPE_SECRET_KEY|[A-Z0-9]*SERVICE_ROLE_KEY|GOOGLE_MAPS_GEOCODING_API_KEY)\b/g;
export async function check(root = ".") {
  const failures = [];
  async function visit(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".") || entry.name === "dist")
        continue;
      const file = join(path, entry.name);
      if (entry.isDirectory()) await visit(file);
      else if (/\.(?:[cm]?[jt]sx?|json)$/.test(entry.name)) {
        const source = await readFile(file, "utf8");
        for (const match of source.matchAll(forbidden)) failures.push(`${file}: ${match[0]}`);
      }
    }
  }
  for (const client of ["apps/mobile", "apps/web"]) {
    try {
      await visit(join(root, client));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return failures;
}
if (process.argv[1]?.endsWith("check-client-secrets.mjs")) {
  const failures = await check();
  if (failures.length) {
    console.error("Server-only names found in client files:\n" + failures.join("\n"));
    process.exitCode = 1;
  }
}
