import { appendFileSync, readFileSync } from "node:fs";
import { eligible, current, gh, repo } from "./common.mjs";

const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
let number;
if (process.env.GITHUB_EVENT_NAME === "pull_request_target") {
  if (eligible(event.pull_request)) number = event.number;
} else if (
  process.env.GITHUB_EVENT_NAME === "workflow_run" &&
  event.workflow_run?.event === "pull_request" &&
  event.workflow_run?.head_repository?.full_name === repo
) {
  const sha = event.workflow_run.head_sha;
  if (!/^[a-f0-9]{40}$/.test(sha ?? "")) throw Error("Invalid CI head");
  const prs = JSON.parse(gh(["api", `repos/${repo}/commits/${sha}/pulls`]));
  const matches = prs.filter((pr) => eligible(pr, sha));
  if (matches.length === 1) number = matches[0].number;
}
if (number) {
  const pr = current(number);
  appendFileSync(process.env.GITHUB_OUTPUT, `number=${number}\nhead=${pr.head.sha}\n`);
}
