import { execFileSync } from "node:child_process";

export function gh(args, input, token = process.env.GH_TOKEN) {
  return execFileSync("gh", args, {
    encoding: "utf8",
    input: input === undefined ? undefined : JSON.stringify(input),
    env: { ...process.env, GH_TOKEN: token },
    maxBuffer: 16 * 1024 * 1024,
    timeout: 60000
  }).trim();
}
export const repo = "khoidle11/TasteApp";
export const api = (path) => JSON.parse(gh(["api", `repos/${repo}/${path}`]));
export function eligible(pr, head) {
  return (
    pr.state === "open" &&
    !pr.draft &&
    pr.user?.login === "khoidle11" &&
    pr.head?.repo?.full_name === repo &&
    pr.base?.ref === "main" &&
    /^(codex\/|feat-)[A-Za-z0-9_-]+$/.test(pr.head?.ref ?? "") &&
    /^[a-f0-9]{40}$/.test(pr.head?.sha ?? "") &&
    (!head || pr.head.sha === head)
  );
}
export function current(number, head) {
  if (!/^[1-9][0-9]*$/.test(String(number))) throw Error("Invalid PR number");
  const pr = api(`pulls/${number}`);
  if (!eligible(pr, head)) throw Error("PR is no longer eligible");
  return pr;
}
