import test from "node:test";
import assert from "node:assert/strict";
import {
  assess,
  assessMixedTarget,
  ciName,
  replacement,
  repository,
  concerns,
  isScopedPath,
  needsPreview,
  hasPreview
} from "./policy.mjs";
const path = "apps/api/src/distance.ts";
function issue() {
  return {
    number: 123,
    title: "TST-10 Fix label",
    author: { login: "khoidle11" },
    headRepository: { nameWithOwner: repository },
    headRefName: "codex/label",
    headRefOid: "1".repeat(40),
    baseRefName: "main",
    baseRefOid: "2".repeat(40),
    isDraft: true,
    mergeable: "MERGEABLE",
    changedFiles: 1,
    files: { nodes: [{ path, changeType: "MODIFIED", additions: 1, deletions: 1 }] },
    reviewThreads: { nodes: [], totalCount: 0 },
    reviews: { nodes: [], totalCount: 0 },
    commits: { nodes: [{ commit: { messageHeadline: "Change label" } }], totalCount: 1 },
    latest: {
      nodes: [
        {
          commit: {
            oid: "1".repeat(40),
            statusCheckRollup: {
              contexts: {
                totalCount: 1,
                nodes: [
                  {
                    databaseId: 1,
                    name: ciName,
                    checkSuite: {
                      app: { databaseId: 15368 },
                      workflowRun: { workflow: { name: "CI" } }
                    },
                    status: "COMPLETED",
                    conclusion: "FAILURE"
                  }
                ]
              }
            }
          }
        }
      ]
    }
  };
}
const code = "export const label = miles.toFixed(2);";
const plan = (pr) => ({
  number: 123,
  key: assess(pr).key,
  path,
  before: "miles.toFixed(2)",
  after: "miles.toFixed(1)",
  failure: "abcd0123456789ef"
});
const ci = (pr) => pr.latest.nodes[0].commit.statusCheckRollup.contexts.nodes[0];

test("a bounded repair is pinned to the exact branch head and only replaces the matching span", () => {
  const pr = issue(),
    input = replacement(pr, plan(pr), code);
  assert.equal(input.expectedHeadOid, pr.headRefOid);
  assert.equal(input.branch.branchName, "codex/label");
  assert.equal(input.fileChanges.additions.length, 1);
  assert.equal(
    Buffer.from(input.fileChanges.additions[0].contents, "base64").toString(),
    "export const label = miles.toFixed(1);"
  );
});

test("green, pending, cancelled and spoofed checks cannot start a repair", () => {
  for (const conclusion of ["SUCCESS", null, "CANCELLED", "TIMED_OUT"]) {
    const pr = issue();
    ci(pr).conclusion = conclusion;
    assert.equal(assess(pr).canRepair, false);
  }
  const pr = issue();
  ci(pr).checkSuite.app.databaseId = 77;
  assert.equal(assess(pr).canRepair, false);
});

test("a new unresolved review changes the receipt and is actionable even on green CI", () => {
  const pr = issue();
  ci(pr).conclusion = "SUCCESS";
  const key = assess(pr).key;
  pr.reviewThreads = { totalCount: 1, nodes: [{ isResolved: false, isOutdated: false }] };
  assert.notEqual(assess(pr).key, key);
  assert.equal(assess(pr).canRepair, true);
  pr.reviewThreads.nodes[0].isOutdated = true;
  assert.equal(assess(pr).canRepair, false);
});

test("branches with incomplete, conflicting, external or sensitive evidence stay read-only", () => {
  for (const mutate of [
    (p) => (p.headRepository = null),
    (p) => (p.author.login = "outsider"),
    (p) => (p.headRefName = "main"),
    (p) => (p.mergeable = "CONFLICTING"),
    (p) => (p.commits.totalCount = 21),
    (p) => (p.reviewThreads.totalCount = 51),
    (p) => (p.changedFiles = 101),
    (p) => (p.headRefOid = "3".repeat(40)),
    (p) => (p.files.nodes[0].changeType = "RENAMED"),
    (p) => (p.files.nodes[0].additions = 500),
    ...[
      ".github/workflows/ci.yml",
      "apps/api/src/clerk-auth.ts",
      "apps/api/src/ranking.ts",
      "apps/mobile/src/payment.ts",
      "apps/api/src/../server.ts",
      "apps/web/src/privacy.ts"
    ].map((name) => (p) => (p.files.nodes[0].path = name))
  ]) {
    const pr = issue();
    mutate(pr);
    assert.equal(assess(pr).canRepair, false, String(mutate));
  }
});

test("changed base, stale key, ambiguous matches, unsafe code and other files fail closed", () => {
  const pr = issue(),
    old = plan(pr);
  pr.baseRefOid = "4".repeat(40);
  assert.throws(() => replacement(pr, old, code));
  for (const after of [
    "console.log(token)",
    "process.env",
    "fetch(url)",
    "import('x')",
    "x".repeat(901),
    "eslint-disable",
    ""
  ]) {
    assert.throws(() => replacement(pr, { ...plan(pr), after }, code));
  }
  assert.throws(() => replacement(pr, plan(pr), code + code));
  assert.throws(() => replacement(pr, { ...plan(pr), path: "apps/web/src/other.ts" }, code));
});

test("a repeated failure and a third repair are refused", () => {
  const pr = issue();
  pr.commits.nodes[0].commit.messageHeadline =
    "[taste-repair] abcd0123456789ef Fix verified PR regression";
  assert.throws(() => replacement(pr, plan(pr), code), /Repeated/);
  pr.commits.nodes.push({ commit: { messageHeadline: "[taste-repair] different" } });
  pr.commits.totalCount++;
  assert.equal(assess(pr).canRepair, false);
});

test("decision hints include data handling and pricing but leave a simple internal correction alone", () => {
  assert.equal(concerns(["apps/api/src/label.ts"]).length, 0);
  assert.equal(concerns(["location.ts", "billing.ts"]).length, 2);
});

test("only lines added in the PR can be replaced, even in an eligible file", async () => {
  const { matchesAddition } = await import("./policy.mjs");
  const patch = "@@ -1 +1 @@\n-old value\n+new value\n untouched";
  assert.equal(matchesAddition(patch, "old value"), false);
  assert.equal(matchesAddition(patch, "untouched"), false);
  assert.equal(matchesAddition(patch, "new value"), true);
  assert.equal(matchesAddition(undefined, "new value"), false);
  assert.equal(matchesAddition(patch, "value\n untouched"), false);
});

test("local CLI simulates review, dry run, exact-head commit, receipt and fresh CI without network", async (t) => {
  const { mkdtempSync, cpSync, writeFileSync, readFileSync, rmSync, existsSync } =
    await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { execFileSync } = await import("node:child_process");
  const cwd = mkdtempSync(join(tmpdir(), "taste-loop-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync(new URL("./", import.meta.url), join(cwd, "tools/review-loop"), { recursive: true });
  const pr = issue();
  const save = () => writeFileSync(join(cwd, "fixture.json"), JSON.stringify(pr));
  save();
  writeFileSync(
    join(cwd, "gh"),
    `#!/usr/bin/env node
const fs=require("node:fs"),pr=require("./fixture.json");
const args=process.argv.slice(3);
if(args.includes("--input")){
 fs.writeFileSync("mutation.json",fs.readFileSync(0));
 console.log(JSON.stringify({data:{createCommitOnBranch:{commit:{oid:"new-commit"}}}}));
}else if(args[0]==="graphql"){
 console.log(JSON.stringify([{data:{repository:{pullRequests:{nodes:[pr]}}}}]));
}else if(args[0].includes("/files?")){
 console.log(JSON.stringify([{filename:pr.files.nodes[0].path,status:"modified",sha:"blob",patch:"+${code}"}]));
}else if(args[0].includes("/contents/")){
 console.log(JSON.stringify({type:"file",sha:"blob",encoding:"base64",size:40,path:pr.files.nodes[0].path,content:Buffer.from("${code}").toString("base64")}));
}else process.exit(1);
`,
    { mode: 0o700 }
  );
  const run = (args, input) =>
    execFileSync(process.execPath, ["tools/review-loop/queue.mjs", ...args], {
      cwd,
      input: JSON.stringify(input),
      encoding: "utf8",
      env: { PATH: cwd + ":" + process.env.PATH }
    }).trim();
  for (const role of ["--cto", "--ux"]) {
    const review = JSON.parse(run(["queue", role]));
    assert.equal(review.repairKey, plan(pr).key);
    assert.match(run(["repair", role], plan(pr)), /Dry run/);
    assert.equal(run(["repair", role, "--publish"], plan(pr)), "new-commit");
    const payload = JSON.parse(readFileSync(join(cwd, "mutation.json"), "utf8"));
    assert.equal(payload.variables.input.expectedHeadOid, pr.headRefOid);
  }
  rmSync(join(cwd, "mutation.json"));
  const result = JSON.parse(run(["queue"]));
  assert.equal(result.canRepair, true);
  assert.match(run(["repair"], plan(pr)), /Dry run/);
  assert.equal(existsSync(join(cwd, "mutation.json")), false);
  assert.equal(run(["repair", "--publish"], plan(pr)), "new-commit");
  const payload = JSON.parse(readFileSync(join(cwd, "mutation.json"), "utf8"));
  assert.equal(payload.variables.input.expectedHeadOid, pr.headRefOid);
  run(["record"], { key: result.key, outcome: "repaired", evidence: "Synthetic regression" });
  assert.equal(run(["queue"]), "");
  const ux = JSON.parse(run(["queue", "--ux"]));
  assert.equal(ux.number, pr.number);
  run(["record", "--ux"], { key: ux.key, outcome: "clear", evidence: "No visual change" });
  assert.equal(run(["queue", "--ux"]), "");
  const cto = JSON.parse(run(["queue", "--cto"]));
  assert.notEqual(cto.key, result.key);
  run(["record", "--cto"], {
    key: cto.key,
    outcome: "clear",
    evidence: "Independent design check"
  });
  assert.equal(run(["queue", "--cto"]), "");
  ci(pr).conclusion = "SUCCESS";
  save();
  assert.equal(JSON.parse(run(["queue"])).canRepair, false);
});

test("new ownership boundaries and proposed reuse require design review", () => {
  for (const text of [
    "packages/utils/src/index.ts",
    "Propose a new bounded context",
    "extract a shared library",
    "new shared package",
    "apps/api/src/shared/formatter.ts"
  ]) {
    assert.ok(
      concerns([text]).some((name) => name.includes("ownership")),
      text
    );
  }
  const pr = issue();
  pr.body = "Propose a shared library";
  assert.equal(assess(pr).canRepair, false);
});

test("ordinary PR template language cannot disable repairs", () => {
  const pr = issue();
  pr.body = "## Test Plan\nVerified on CI.\n## SWE checklist\n- [x] Reviewed latest ADRs";
  assert.equal(assess(pr).canRepair, true);
});

test("presentation requires review while binary assets remain outside autonomous edits", () => {
  for (const source of [
    "apps/web/src/Card.tsx",
    "apps/mobile/src/badge.ts",
    "apps/web/app/page.tsx",
    "assets/ramen.webp",
    "packages/ui/tokens.json"
  ]) {
    const pr = issue();
    pr.files.nodes[0].path = source;
    assert.equal(assess(pr).canRepair, isScopedPath(pr.number, source), source);
    assert.ok(
      assess(pr).decisions.some((t) => t.includes("Visual")),
      source
    );
  }
});

test("routine frontend and test paths are eligible while protected paths stay read-only", () => {
  for (const p of ["apps/web/app/dishes/page.tsx", "apps/web/test/restaurant-presentation.test.ts"])
    assert.equal(isScopedPath(1, p), true);
  for (const p of ["apps/web/src/auth.tsx", "tools/review-loop/policy.mjs", "apps/web/proxy.ts"])
    assert.equal(isScopedPath(1, p), false);
  const pr = issue();
  pr.files.nodes[0].path = "apps/web/app/dishes/page.tsx";
  assert.equal(assess(pr).canRepair, true);
});

test("frontend previews require actual HTTPS image or labeled preview links", () => {
  assert.equal(needsPreview("apps/web/app/dishes/page.tsx"), true);
  assert.equal(needsPreview("apps/web/test/page.test.ts"), false);
  assert.equal(hasPreview("![Desktop](https://example.com/render.png)"), true);
  assert.equal(hasPreview("[Mobile preview](https://example.com/demo)"), true);
  assert.equal(hasPreview("[Preview](http://example.com/demo)"), false);
  assert.equal(hasPreview("Preview pending"), false);
});

test("reviewed mixed PRs allow only a routine frontend or test target", () => {
  const pr = issue();
  pr.files.nodes[0].path = "apps/web/app/dishes/page.tsx";
  pr.files.nodes.push({
    path: "prisma/schema.prisma",
    changeType: "MODIFIED",
    additions: 1,
    deletions: 0
  });
  pr.changedFiles = 2;
  ci(pr).conclusion = "SUCCESS";
  const scoped = {
    ...plan(pr),
    path: pr.files.nodes[0].path,
    scopeReview: { head: pr.headRefOid, unrelatedDecisionsReviewed: true, routineRestoration: true }
  };
  assert.equal(assess(pr).canRepair, false);
  assert.equal(assessMixedTarget(pr, scoped), true);
  assert.throws(() => replacement(pr, scoped, code));
  assert.doesNotThrow(() => replacement(pr, scoped, code, true));
  assert.equal(assessMixedTarget(pr, { ...scoped, path: "prisma/schema.prisma" }), false);
  assert.equal(
    assessMixedTarget(pr, {
      ...scoped,
      scopeReview: { ...scoped.scopeReview, head: "3".repeat(40) }
    }),
    false
  );
  assert.equal(
    assessMixedTarget(pr, {
      ...scoped,
      scopeReview: { ...scoped.scopeReview, routineRestoration: false }
    }),
    false
  );
  pr.headRepository = null;
  assert.equal(assessMixedTarget(pr, scoped), false);
});
