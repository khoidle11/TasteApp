import { createHash } from "node:crypto";

export const repository = "khoidle11/TasteApp";
export const ciName = "Install, lint, typecheck, test, and build";
export const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

const topics = [
  [
    "Visual and UX review for possible changes to appearance or interaction",
    /^(apps\/(web|mobile)\/(src|app|public|assets)\/|packages\/(ui|design|tokens)\/)|\.(tsx|jsx|css|scss|svg|png|webp|gif|jpe?g|avif|woff2?|ttf|mp4|mov)$|visual design|user journey|navigation flow/i
  ],
  [
    "Human design review of ownership or shared-library proposals",
    /bounded[ _-]?contexts?|shared[ _-]?(?:librar(?:y|ies)|packages?|modules?|utilities|kernel|sdk)|(?:^|\/)(?:packages|shared|libs|contexts|common)\//i
  ],
  [
    "Ranking, review integrity or public promises",
    /rank|moderation|dish.?review|review.?integrity|verification.?state|restaurant.?dish|match|trust|legal|marketing|product|context\.md/i
  ],
  [
    "Identity, data use or retention",
    /auth|clerk|location|geocod|account|identity|privac|analytics|logger|events|token|session/i
  ],
  [
    "Money or business terms",
    /price|billing|payment|subscription|sponsor|monetiz|payment.?checkout/i
  ],
  [
    "Deployment, schema, dependencies or engineering policy",
    /^(\.github|\.agents|tools|prisma|infra|docs\/(adr|delivery))\/|package\.json|lock\.|config|docker|compose|agents\.md|claude\.md|\.env/i
  ]
];

export function concerns(paths) {
  return topics
    .filter(([, pattern]) => paths.some((path) => pattern.test(path)))
    .map(([name]) => name);
}

const eligiblePath = /^apps\/api\/src\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.ts$/;
// Owner-authorized, narrow repairs for these review outcomes only.
const scopedPaths = new Map([
  [53, new Set(["apps/web/app/dishes/page.tsx", "apps/web/app/suggest-place/page.tsx"])],
  [54, new Set(["apps/web/test/restaurant-presentation.test.ts", "apps/web/test/proxy-matcher.test.ts"])]
]);
const approvedHeads = new Map([
  [53, "40625453ca6ec776041fa84eeaf5b0af3ff26aa9"],
  [54, "5e4cd9a120b9757009b579e17d7275e6650c7535"]
]);
export function isScopedPath(number, path) {
  return scopedPaths.get(number)?.has(path) ?? false;
}
const sensitive =
  /prisma|database|cookie|password|process\s*\.|fetch\s*\(|child_process|https?:|permission|secret|bearer|authorization|eval\s*\(|new Function|import\s*\(|require\s*\(|dangerouslySetInnerHTML|eslint-disable|@ts-|innerHTML|document\.|localStorage|console\.|\bexec\b|\bwriteFile|\bheaders|\bredirect|\bimport\b/i;
export function assess(pr) {
  const files = pr.files?.nodes ?? [],
    paths = files.map((f) => f.path);
  const scoped = approvedHeads.get(pr.number) === pr.headRefOid;
  const decisions = scoped ? [] : concerns([...paths, pr.title ?? "", pr.body ?? ""]);
  const latest = pr.latest.nodes[0].commit;
  const contexts = latest.statusCheckRollup?.contexts;
  const checks = contexts?.nodes ?? [];
  const ci = checks.filter(
    (c) =>
      c.name === ciName &&
      c.checkSuite?.app?.databaseId === 15368 &&
      c.checkSuite.workflowRun?.workflow?.name === "CI"
  );
  const threads = pr.reviewThreads.nodes;
  const unresolved = threads.filter((t) => !t.isResolved && !t.isOutdated).length;
  const attempts = pr.commits.nodes.filter((c) =>
    c.commit.messageHeadline.startsWith("[taste-repair]")
  ).length;
  const status = ci.length === 1 && ci[0].status === "COMPLETED" ? ci[0].conclusion : "WAIT";
  const reasons = [];
  if (
    pr.headRepository?.nameWithOwner !== repository ||
    pr.author?.login !== "khoidle11" ||
    pr.baseRefName !== "main" ||
    !/^(codex\/|feat-)[A-Za-z0-9_-]+$/.test(pr.headRefName) ||
    pr.headRefName === "feat-TST-92-pr-review-loop"
  )
    reasons.push("external or protected branch");
  if (pr.mergeable !== "MERGEABLE") reasons.push("conflict or mergeability unknown");
  if (
    latest.oid !== pr.headRefOid ||
    !contexts ||
    contexts.totalCount !== checks.length ||
    pr.commits.totalCount !== pr.commits.nodes.length ||
    pr.reviewThreads.totalCount !== threads.length ||
    pr.changedFiles !== files.length
  )
    reasons.push("stale or incomplete evidence");
  if (
    !scoped && (!files.length ||
    files.length > 8 ||
    files.some(
      (f) =>
        !(isScopedPath(pr.number, f.path)
          ? ["MODIFIED", "ADDED"].includes(f.changeType)
          : f.changeType === "MODIFIED" && eligiblePath.test(f.path)) ||
        /http|server|repository|middleware|client|api-key|security|catalog|admin/i.test(f.path)
    ) ||
    files.reduce((n, f) => n + f.additions + f.deletions, 0) > 240)
  )
    reasons.push("outside automatic edit scope");
  if (decisions.length) reasons.push("check decision scope");
  if (attempts >= 2) reasons.push("two repair commits reached");
  if (!/^TST-\d+\b/.test(pr.title ?? "")) reasons.push("missing primary Linear issue");
  if (status !== "FAILURE" && !(status === "SUCCESS" && (unresolved || (scoped && scopedPaths.has(pr.number)))))
    reasons.push("no actionable CI or review failure");
  const key = hash([
    pr.title,
    pr.body,
    pr.number,
    pr.baseRefOid,
    pr.headRefOid,
    pr.mergeable,
    pr.isDraft,
    pr.reviews,
    threads,
    checks.map((c) => [c.databaseId, c.status, c.conclusion]),
    "v2"
  ]);
  return {
    number: pr.number,
    issue: pr.title?.match(/^TST-\d+\b/)?.[0] ?? null,
    base: pr.baseRefOid,
    head: pr.headRefOid,
    key,
    draft: pr.isDraft,
    ci: status,
    unresolved,
    attempts,
    decisions,
    reasons,
    canRepair: reasons.length === 0
  };
}

// Only one exact, small replacement in an already modified source file. Never execute PR code.
export function replacement(pr, plan, original) {
  const review = assess(pr);
  if (!review.canRepair || review.key !== plan.key || plan.number !== pr.number)
    throw Error("Not eligible or review is stale");
  const { path, before, after, failure } = plan;
  if (
    !pr.files.nodes.some((f) => f.path === path) ||
    (scopedPaths.has(pr.number) && (approvedHeads.get(pr.number) !== pr.headRefOid || !isScopedPath(pr.number, path))) ||
    !/^[a-f0-9]{16}$/.test(failure) ||
    typeof failure !== "string"
  )
    throw Error("Invalid target or failure ID");
  if (
    pr.commits.nodes.some((c) => c.commit.messageHeadline.startsWith("[taste-repair] " + failure))
  )
    throw Error("Repeated failure");
  if (
    [before, after].some(
      (s) =>
        typeof s !== "string" ||
        !s.trim() ||
        s.length > 900 ||
        s.split("\n").length > 15 ||
        s.includes("\0") ||
        sensitive.test(s) ||
        concerns([s]).length
    )
  )
    throw Error("Sensitive or oversized edit");
  if (
    before === after ||
    original.split(before).length !== 2 ||
    original.includes("\0") ||
    original.includes("\uFFFD") ||
    Buffer.byteLength(original) > 100000
  )
    throw Error("Ambiguous or invalid source");
  const contents = Buffer.from(original.replace(before, () => after)).toString("base64");
  return {
    branch: { repositoryNameWithOwner: repository, branchName: pr.headRefName },
    expectedHeadOid: review.head,
    message: { headline: "[taste-repair] " + failure + " Fix verified PR regression" },
    fileChanges: { additions: [{ path, contents }] }
  };
}

// GitHub's per-file patches contain unified hunks. Missing or truncated changes are read-only.
export function matchesAddition(patch, before) {
  if (typeof patch !== "string" || typeof before !== "string" || !before.trim()) return false;
  let group = [];
  for (const line of patch.split("\n")) {
    if (line.startsWith("+")) {
      group.push(line.slice(1));
    } else {
      if (group.join("\n").includes(before)) return true;
      group = [];
    }
  }
  return group.join("\n").includes(before);
}
