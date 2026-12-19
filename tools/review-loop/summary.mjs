import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { concerns, needsPreview, hasPreview } from "./policy.mjs";
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")).pull_request;
const files = JSON.parse(readFileSync(join(process.env.RUNNER_TEMP, "files.json"), "utf8")).flat();
if (files.length !== event.changed_files) throw Error("File coverage incomplete. Review manually.");
const topics = concerns([
  event.title,
  event.body ?? "",
  ...files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean))
]);
const lines = [
  "## TasteApp review",
  "Inspected " + files.length + " changed paths for " + event.head.sha + ".",
  "This read-only check highlights possible decisions. Local Codex reviews the actual diff, CI and unresolved feedback separately.",
  "Group all visible design changes and major user journeys for human approval. Skip requests for an incidental fix that restores the same approved appearance and behavior.",
  ...topics.map((t) => "- " + t),
  topics.length
    ? "New bounded contexts and potential shared libraries always need human review. For other topics check existing policy first."
    : "No sensitive path matched. Review the behavior before concluding it is routine.",
  "If there is a new decision, explain the normal outcome, an exception, a worst case, growth costs, affected groups and a reversible recommendation."
];
appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");

if (files.some((file) => needsPreview(file.filename)) && !hasPreview(event.body ?? "")) {
  throw Error(
    "Frontend PRs must include an HTTPS preview, render or screenshot link in the description."
  );
}
