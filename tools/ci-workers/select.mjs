import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { current } from "./common.mjs";

const number = Number(process.env.PR_NUMBER);
const head = process.env.PR_HEAD;
current(number, head);
const roles = ["engineering", "cto", "ux"];
const reviews = roles.map((role) => {
  const r = JSON.parse(readFileSync(`results/review-${role}/review-result.json`, "utf8"));
  if (
    !["clear", "decision", "blocked", "fix"].includes(r.disposition) ||
    typeof r.summary !== "string" ||
    r.summary.length > 2500
  )
    throw Error("Invalid review");
  return { role, summary: r.summary, disposition: r.disposition, repair: r.repair };
});
function queue(args, input) {
  return execFileSync(process.execPath, ["tools/review-loop/queue.mjs", ...args], {
    encoding: "utf8",
    input: input && JSON.stringify(input),
    timeout: 120000,
    env: process.env,
    maxBuffer: 16 * 1024 * 1024
  }).trim();
}
let plan = null;
const rows = queue(["all"])
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const pr = rows.find((r) => r.number === number && r.head === head);
if (!pr) throw Error("Stale queue");
for (const review of reviews) {
  if (plan || review.disposition !== "fix" || !review.repair || !pr.canRepair) continue;
  const { path, before, after, symptom } = review.repair;
  if (![path, before, after, symptom].every((v) => typeof v === "string") || !symptom.trim())
    continue;
  const failure = createHash("sha256")
    .update(symptom.trim().toLowerCase().replace(/\s+/g, " "))
    .digest("hex")
    .slice(0, 16);
  const candidate = { number, key: pr.key, path, before, after, failure };
  try {
    if (queue(["repair"], candidate).includes("Dry run accepted")) plan = candidate;
  } catch {
    // Ineligible proposals stay advisory. No mutation occurs during a dry run.
  }
}
writeFileSync("selected.json", JSON.stringify({ number, head, reviews, plan }));
appendFileSync(process.env.GITHUB_OUTPUT, `has_plan=${Boolean(plan)}\n`);
