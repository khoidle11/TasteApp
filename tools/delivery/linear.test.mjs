import { test } from "node:test";
import assert from "node:assert/strict";
import { assess, links, reconcile } from "./linear.mjs";

const description =
  "## Acceptance criteria\n- [x] Show distance\n- [ ] Hide pending\n## Blocked by\nTST-3";
const evidence = ["Show distance", "Hide pending"];
test("require explicit scope and ignore incidental references", () => {
  assert.deepEqual(
    [...links({ body: "Refs TST-3\nFixes TST-4\nSee TST-2\nVerify TST-7" })],
    [
      ["TST-3", false],
      ["TST-4", true],
      ["TST-7", true]
    ]
  );
  assert.deepEqual([...links({ title: "TST-8 works" })], [["TST-8", false]]);
});
test("reject missing, stale, partial, malformed or failed proof", () => {
  assert.deepEqual(assess(description, true, true, evidence), []);
  assert.match(assess(description, true, true, evidence.slice(1))[0], /Show distance/);
  for (const input of [
    "",
    description + "\n## Acceptance criteria",
    description.replace("- [x]", "1."),
    description.replace("distance", "cost")
  ])
    assert.ok(assess(input, true, true, evidence).length);
  assert.ok(assess(description, false, true, evidence).length);
  assert.ok(assess(description, true, false, evidence).length);
});
function fixture(afterRead = () => {}) {
  const issue = {
    id: "uuid",
    identifier: "TST-8",
    description,
    state: { name: "In Review", type: "started" },
    team: {
      key: "TST",
      states: {
        nodes: [
          { name: "Done", id: "done" },
          { name: "QA Testing", id: "qa" }
        ]
      }
    },
    comments: { nodes: [] }
  };
  const writes = [];
  async function linear(query, variables) {
    if (query.startsWith("query")) {
      const snapshot = structuredClone(issue);
      afterRead(issue);
      return { issue: snapshot };
    }
    assert.match(query, /write:comment(Create|Update)\(/);
    writes.push(variables);
    if (variables.body) issue.comments.nodes = [{ id: "comment", body: variables.body }];
    return { write: { success: true } };
  }
  const run = { sha: "abc", url: "url", pr: "pr", passed: true, evidence: { "TST-8": evidence } };
  return { issue, writes, run, review: () => reconcile("TST-8", true, run, linear) };
}
test("recommend Done for proven issues and preserve terminal states", async () => {
  const { issue, writes, review } = fixture();
  await review();
  issue.state.type = "completed";
  await review();
  assert.equal(writes.length, 1);
  assert.match(writes[0].body, /Recommended status: Done/);
});
test("explain QA gaps once per merge, update on retry", async () => {
  const { issue, writes, review, run } = fixture();
  run.passed = false;
  await review();
  assert.match(writes[0].body, /Show distance/);
  assert.match(writes[0].body, /Recommended status: QA Testing/);
  issue.state.name = "QA Testing";
  await review();
  assert.equal(writes.length, 1);
  run.passed = true;
  run.evidence = {};
  await review();
  assert.equal(writes[1].id, "comment");
});

for (const type of ["completed", "canceled"]) {
  test("preserve concurrent human decision: " + type, async () => {
    const { issue, review, run, writes } = fixture((current) => {
      current.state = { type, name: type === "completed" ? "Done" : "Canceled" };
    });
    run.passed = type === "canceled";
    await review();
    assert.equal(issue.state.type, type);
    assert.equal(writes.length, 1);
    assert.ok(writes[0].body);
  });
}
