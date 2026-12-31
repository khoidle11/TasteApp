import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { current, gh, repo } from "./common.mjs";

const { number, head, reviews, plan } = JSON.parse(readFileSync("selection/selected.json", "utf8"));
if (String(number) !== process.env.PR_NUMBER || head !== process.env.PR_HEAD)
  throw Error("Stale selection");
current(number, head);
let result = "No eligible repair proposed.";
if (plan) {
  result = "Repair not published: verification or repair token unavailable.";
  if (process.env.VERIFIED === "success" && process.env.REPAIR_TOKEN) {
    const env = { ...process.env, GH_TOKEN: process.env.REPAIR_TOKEN };
    delete env.REPAIR_TOKEN;
    const run = (args) =>
      execFileSync(process.execPath, ["tools/review-loop/queue.mjs", ...args], {
        env,
        input: JSON.stringify(plan),
        encoding: "utf8",
        timeout: 120000
      }).trim();
    try {
      run(["repair"]);
      const commit = run(["repair", "--publish"]);
      if (!/^[a-f0-9]{40}$/.test(commit)) throw Error("Unexpected commit response");
      result = `Verified repair committed as ${commit}. Fresh CI is required.`;
    } catch {
      result = "Repair not confirmed. Check the branch and CI before retrying.";
    }
  }
}
const marker = `<!-- taste-ci-workers:${head} -->`;
const comments = JSON.parse(
  gh(["api", "--paginate", "--slurp", `repos/${repo}/issues/${number}/comments?per_page=100`])
).flat();
const previous = comments.find(
  (c) => c.user?.login === "github-actions[bot]" && c.body?.includes(marker)
);
{
  const body = [
    marker,
    `### TasteApp workers · \`${head}\``,
    ...reviews.map((r) => `**${r.role} — ${r.disposition}**\n\n${r.summary}`),
    `**Repair**: ${result}`,
    "Reviews are advisory. Human decisions remain required."
  ].join("\n\n");
  if (previous) {
    if (previous.body !== body)
      gh(
        [
          "api",
          "--method",
          "PATCH",
          `repos/${repo}/issues/comments/${previous.id}`,
          "--input",
          "-"
        ],
        { body }
      );
  } else {
    gh(["api", "--method", "POST", `repos/${repo}/issues/${number}/comments`, "--input", "-"], {
      body
    });
  }
}
