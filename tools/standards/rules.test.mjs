import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

// Exercise the same flat config and workspace cwd as Turbo, including overrides.
const eslint = new ESLint({
  cwd: fileURLToPath(new URL("../../apps/api/", import.meta.url)),
  // Each lintText fixture replaces the same file. CI single-run mode can reuse its on-disk AST.
  overrideConfig: {
    languageOptions: { parserOptions: { disallowAutomaticSingleRunInference: true } }
  }
});
async function diagnostics(code, filePath = "src/http.ts") {
  const [result] = await eslint.lintText(code, { filePath });
  assert.ok(result);
  assert.equal(result.fatalErrorCount, 0, result.messages[0]?.message);
  return result.messages.filter((m) => m.ruleId?.startsWith("taste/"));
}

test("TASTE001 keeps raw console and stream writes inside the event adapter", async () => {
  for (const code of [
    "console.error(error);",
    "globalThis.console.log(token);",
    "process.stderr.write(body);",
    "process['stdout'].write(url);",
    "const leak = console;"
  ]) {
    const messages = await diagnostics(code);
    assert.deepEqual(
      messages.map((m) => [m.ruleId, m.line]),
      [["taste/safe-log", 1]],
      code
    );
  }
  assert.deepEqual(await diagnostics('logger.error("account.failed");'), []);
  assert.deepEqual(await diagnostics("console.log(line);", "src/events.ts"), []);
});

test("TASTE002 keeps Prisma behind repository adapters", async () => {
  for (const code of [
    'import type { Prisma } from "@prisma/client";',
    'export * from "@prisma/client";',
    'await import("@prisma/client");',
    'require("@prisma/client");'
  ]) {
    assert.deepEqual(
      (await diagnostics(code)).map((m) => m.ruleId),
      ["taste/prisma-adapter"],
      code
    );
  }
  assert.deepEqual(
    await diagnostics(
      'import { PrismaClient } from "@prisma/client";',
      "src/prisma-catalog-submission-repository.ts"
    ),
    []
  );
  assert.deepEqual(
    await diagnostics(
      'import type { CatalogSubmissionRepository } from "./catalog-submission.js";'
    ),
    []
  );
});
