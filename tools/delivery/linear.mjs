import { pathToFileURL } from "node:url";

export function links(pr) {
  const tickets = new Map();
  for (const line of (pr.body ?? "").split(/\r?\n/)) {
    const match =
      /^(?:- )?(Fixes|Closes|Resolves|Verify|Related to|Refs) (?:https:\/\/linear\.app\/khoile11\/issue\/)?(TST-\d+)(?:\/[\w-]+)?\.?$/i.exec(
        line.trim()
      );
    if (!match) continue;
    const id = match[2].toUpperCase();
    const partial = /^(related to|refs)$/i.test(match[1]);
    tickets.set(id, tickets.get(id) === false ? false : !partial);
  }
  if (!tickets.size) {
    const ids = new Set(pr.title.toUpperCase().match(/\bTST-\d+\b/g));
    if (ids.size === 1) tickets.set([...ids][0], false);
  }
  return tickets;
}

export function assess(description, complete, passed, evidence) {
  const lines = (description ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const headings = lines.flatMap((line, i) =>
    /^#{1,6} acceptance criteria:?$/i.test(line) ? [i] : []
  );
  const gaps = [];
  if (!complete)
    gaps.push(
      "Partial reference. Confirm the remaining scope in a follow-up PR with a Verify line."
    );
  if (!passed)
    gaps.push("Repair or rerun the merged CI checks and record a passing acceptance run.");
  if (headings.length !== 1)
    gaps.push(
      "Define one Acceptance criteria section with a separate bullet for each observable outcome."
    );
  else {
    let count = 0;
    for (const line of lines.slice(headings[0] + 1)) {
      if (/^#{1,2} /.test(line)) break;
      const criterion = /^[-*] (?:\[[ xX]\] )?(.+)$/.exec(line)?.[1];
      if (!criterion) gaps.push("Clarify as a testable bullet: " + line);
      else {
        count++;
        if (!passed || !evidence.includes(criterion))
          gaps.push("Demonstrate and record the result: " + criterion);
      }
    }
    if (!count) gaps.push("List the expected outcomes before sign-off.");
  }
  return gaps;
}

async function request(url, authorization, body) {
  const response = await fetch(url, {
    headers: { authorization, "content-type": "application/json" },
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Error("Request failed: " + response.status);
  const result = await response.json();
  if (result.errors?.length) throw Error("Linear rejected the GraphQL operation");
  return result;
}

export async function reconcile(id, complete, run, linear) {
  const { issue } = await linear(
    `query($id:String!){issue(id:$id){
    id identifier description archivedAt state{name type}
    team{key states{nodes{id name}}}
    comments(last:50){nodes{id body}}
  }}`,
    { id }
  );
  if (issue.identifier !== id || issue.team.key !== "TST") throw Error("Unexpected issue");
  if (issue.archivedAt || ["completed", "canceled", "duplicate"].includes(issue.state.type)) return;
  const gaps = assess(issue.description, complete, run.passed, run.evidence[id] ?? []);
  const target = gaps.length ? "QA Testing" : "Done";
  const state = issue.team.states.nodes.find((s) => s.name === target);
  if (!state) throw Error("Missing Linear state " + target);
  if (gaps.length) {
    const marker = "TasteApp merge review " + run.sha;
    const body = [
      marker,
      "",
      run.pr + " · [CI run](" + run.url + ")",
      "",
      "Before closing " + id + ":",
      ...gaps.map((g) => "- " + g)
    ].join("\n");
    const previous = issue.comments.nodes.find((c) => c.body.startsWith(marker));
    if (previous?.body !== body) {
      const result = previous
        ? await linear(
            "mutation($id:String!,$body:String!){write:commentUpdate(id:$id,input:{body:$body}){success}}",
            { id: previous.id, body }
          )
        : await linear(
            "mutation($id:String!,$body:String!){write:commentCreate(input:{issueId:$id,body:$body}){success}}",
            { id: issue.id, body }
          );
      if (!result.write.success) throw Error("Comment failed");
    }
  }
  if (issue.state.name !== target) {
    const result = await linear(
      "mutation($id:String!,$state:String!){issueUpdate(id:$id,input:{stateId:$state}){success}}",
      { id: issue.id, state: state.id }
    );
    if (!result.issueUpdate.success) throw Error("Transition failed");
  }
  console.log(id, target);
}

async function main(env) {
  const sha = env.GITHUB_SHA;
  const repo = env.GITHUB_REPOSITORY;
  const prs = await request(
    "https://api.github.com/repos/" + repo + "/commits/" + sha + "/pulls",
    "Bearer " + env.GITHUB_TOKEN
  );
  const merged = prs.filter(
    (p) => p.merged_at && p.base.ref === "main" && p.merge_commit_sha === sha
  );
  if (merged.length !== 1) return console.log("No unique merged PR for this push");
  const [pr] = merged;
  const run = {
    sha,
    pr: pr.html_url,
    url: "https://github.com/" + repo + "/actions/runs/" + env.GITHUB_RUN_ID,
    passed: env.CHECKS === "success",
    evidence: JSON.parse(env.EVIDENCE || "{}")
  };
  const tickets = links(pr);
  if (!env.LINEAR_API_KEY) throw Error("Configure LINEAR_API_KEY");
  if (!tickets.size) {
    const { data } = await request("https://api.linear.app/graphql", env.LINEAR_API_KEY, {
      query:
        'query { teams(filter: {key: {eq: "TST"}}) { nodes { key states { nodes { name } } } } }'
    });
    const states = data.teams.nodes.find((team) => team.key === "TST")?.states.nodes ?? [];
    for (const name of ["Done", "QA Testing"]) {
      if (!states.some((state) => state.name === name))
        throw Error("Cannot read TST state " + name);
    }
    return console.log("Verified Linear team and states. No linked ticket, no writes.");
  }
  for (const [id, complete] of tickets) {
    await reconcile(
      id,
      complete,
      run,
      async (query, variables) =>
        (await request("https://api.linear.app/graphql", env.LINEAR_API_KEY, { query, variables }))
          .data
    );
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(process.env);
