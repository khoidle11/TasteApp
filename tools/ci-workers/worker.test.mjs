import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { eligible } from "./common.mjs";

const head = "a".repeat(40);
const pr = {
  state: "open",
  draft: false,
  user: { login: "khoidle11" },
  head: { repo: { full_name: "khoidle11/TasteApp" }, ref: "codex/example", sha: head },
  base: { ref: "main" }
};

test("only current owner branches targeting main are eligible", () => {
  assert.equal(eligible(pr, head), true);
  assert.equal(eligible(pr, "b".repeat(40)), false);
  for (const changed of [
    { ...pr, draft: true },
    { ...pr, state: "closed" },
    { ...pr, user: { login: "other" } },
    { ...pr, base: { ref: "release" } },
    { ...pr, head: { ...pr.head, repo: { full_name: "other/TasteApp" } } }
  ])
    assert.equal(eligible(changed, head), false);
});

test("apply replaces one exact span and rejects ambiguous or symlinked targets", () => {
  const dir = mkdtempSync(join(tmpdir(), "taste-worker-test-"));
  const apply = fileURLToPath(new URL("./apply.mjs", import.meta.url));
  const path = "apps/api/src/example.ts";
  const target = join(dir, "candidate", path);
  const run = () => execFileSync(process.execPath, [apply], { cwd: dir, stdio: "pipe" });
  try {
    mkdirSync(join(dir, "selection"));
    mkdirSync(join(dir, "candidate/apps/api/src"), { recursive: true });
    writeFileSync(
      join(dir, "selection/selected.json"),
      JSON.stringify({
        plan: { number: 1, path, before: "old", after: "new" }
      })
    );
    writeFileSync(target, "old");
    run();
    assert.equal(readFileSync(target, "utf8"), "new");
    writeFileSync(target, "old old");
    assert.throws(run);
    rmSync(target);
    writeFileSync(join(dir, "outside"), "old");
    symlinkSync(join(dir, "outside"), target);
    assert.throws(run);
    assert.equal(readFileSync(join(dir, "outside"), "utf8"), "old");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
