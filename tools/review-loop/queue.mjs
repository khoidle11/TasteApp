import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import {
  assess,
  repository,
  replacement,
  matchesAddition,
  isScopedPath,
  assessMixedTarget
} from "./policy.mjs";

function api(args, input) {
  return JSON.parse(
    execFileSync("gh", ["api", ...args], {
      encoding: "utf8",
      input,
      timeout: 45000,
      maxBuffer: 16 * 1024 * 1024
    })
  );
}
function open() {
  const query = readFileSync(new URL("./open.graphql", import.meta.url), "utf8");
  return api(["graphql", "--paginate", "--slurp", "-f", "query=" + query]).flatMap((page) => {
    if (page.errors) throw Error("Incomplete PR data");
    return page.data.repository.pullRequests.nodes;
  });
}
const flags = process.argv.slice(2);
if (flags.includes("--cto") && flags.includes("--ux")) throw Error("Choose one reviewer role");
const role = flags.includes("--cto") ? "cto" : flags.includes("--ux") ? "ux" : "engineering";
const advisory = role !== "engineering";
const dir = new URL("../../.review-state/" + role + "/", import.meta.url);
const file = (key) => new URL(key + ".json", dir);
const mixedScope = flags.includes("--reviewed-mixed-scope");
const [command, arg] = flags.filter(
  (flag) => !["--cto", "--ux", "--reviewed-mixed-scope"].includes(flag)
);
if (["queue", "all"].includes(command)) {
  for (const result of open().map(assess)) {
    if (advisory) {
      result.repairKey = result.key;
      result.key = [result.number, result.base, result.head].join("-");
    }
    if (command === "all" || !existsSync(file(result.key))) console.log(JSON.stringify(result));
  }
} else if (command === "record") {
  const receipt = JSON.parse(readFileSync(0, "utf8"));
  if (
    !(advisory ? /^[0-9]+-[a-f0-9]{40}-[a-f0-9]{40}$/ : /^[a-f0-9]{64}$/).test(receipt.key) ||
    !["clear", "decision", "blocked", "repaired"].includes(receipt.outcome) ||
    typeof receipt.evidence !== "string" ||
    !receipt.evidence.trim() ||
    receipt.evidence.length > 1200
  )
    throw Error("Invalid receipt");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(
    file(receipt.key),
    JSON.stringify({
      outcome: receipt.outcome,
      evidence: receipt.evidence,
      at: new Date().toISOString()
    }),
    { mode: 0o600, flag: "wx" }
  );
} else if (command === "repair") {
  const plan = JSON.parse(readFileSync(0, "utf8"));
  const pr = open().find((p) => p.number === plan.number);
  if (
    !pr ||
    (!assess(pr).canRepair && !(mixedScope && assessMixedTarget(pr, plan))) ||
    !pr.files.nodes.some((f) => f.path === plan.path) ||
    existsSync(
      file(advisory ? [pr.number, pr.baseRefOid, pr.headRefOid].join("-") : assess(pr).key)
    )
  )
    throw Error("Ineligible, closed or completed");
  const changed = api(["repos/" + repository + "/pulls/" + pr.number + "/files?per_page=100"]).find(
    (f) => f.filename === plan.path
  );
  if (
    (changed?.status !== "modified" &&
      !(changed?.status === "added" && isScopedPath(pr.number, plan.path))) ||
    !matchesAddition(changed.patch, plan.before)
  )
    throw Error("Outside added lines");
  const blob = api(["repos/" + repository + "/contents/" + plan.path + "?ref=" + pr.headRefOid]);
  if (
    changed.sha !== blob.sha ||
    blob.type !== "file" ||
    blob.encoding !== "base64" ||
    blob.path !== plan.path ||
    blob.size > 100000
  )
    throw Error("Unexpected file");
  const input = replacement(
    pr,
    plan,
    Buffer.from(blob.content, "base64").toString("utf8"),
    mixedScope
  );
  if (arg !== "--publish") console.log("Dry run accepted. No commit created.");
  else {
    const query =
      "mutation($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}";
    const result = api(
      ["graphql", "--input", "-"],
      JSON.stringify({ query, variables: { input } })
    );
    console.log(result.data.createCommitOnBranch.commit.oid);
  }
} else throw Error("Use queue, all, record or repair [--publish]");
