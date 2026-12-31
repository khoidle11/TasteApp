import { writeFileSync } from "node:fs";
import { current, gh, repo } from "./common.mjs";

const number = process.env.PR_NUMBER;
const pr = current(number, process.env.PR_HEAD);
const pages = JSON.parse(
  gh(["api", "--paginate", "--slurp", `repos/${repo}/pulls/${number}/files?per_page=100`])
);
const files = pages.flat();
if (files.length !== pr.changed_files) throw Error("Incomplete PR file list");
const checks = JSON.parse(
  gh(["api", `repos/${repo}/commits/${pr.head.sha}/check-runs?per_page=100`])
);
current(number, pr.head.sha);
writeFileSync(
  ".review-input.json",
  JSON.stringify({
    number,
    head: pr.head.sha,
    base: pr.base.sha,
    title: pr.title,
    body: pr.body,
    files: files.map(({ filename, status, patch }) => ({ filename, status, patch: patch ?? null })),
    checks: checks.check_runs.map(({ name, status, conclusion }) => ({ name, status, conclusion })),
    checkCount: checks.total_count
  })
);
