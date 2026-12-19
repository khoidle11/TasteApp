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
// Routine frontend behavior and regression coverage can be repaired after review.
export function isScopedPath(_number, path) {
  return (
    /^(?:apps\/(?:web|mobile)\/(?:app|src)\/[a-zA-Z0-9_/-]+\.(?:ts|tsx)|apps\/(?:api|web|mobile)\/(?:test|tests)\/[a-zA-Z0-9_/. -]+\.test\.tsx?)$/.test(
      path
    ) &&
    !/auth|clerk|session|permission|identity|token|security|middleware|proxy|ranking|moderation|billing|\.\./i.test(
      path
    )
  );
}
export function needsPreview(path) {
  return (
    /^(?:apps\/(?:web|mobile)\/(?:app|src|public|assets)\/|packages\/(?:ui|design|tokens)\/)/.test(
      path
    ) && !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(path)
  );
}
export function hasPreview(body = "") {
  return /!\[[^\]]*\]\(https:\/\/[^\s)]+\)|\[(?:[^\]]*(?:preview|render|screenshot|demo)[^\]]*)\]\(https:\/\/[^\s)]+\)/i.test(
    body
  );
}
const sensitive =
  /prisma|database|cookie|password|process\s*\.|fetch\s*\(|child_process|https?:|permission|secret|bearer|authorization|eval\s*\(|new Function|import\s*\(|require\s*\(|dangerouslySetInnerHTML|eslint-disable|@ts-|innerHTML|document\.|localStorage|console\.|\bexec\b|\bwriteFile|\bheaders|\bredirect|\bimport\b/i;
export function assess(pr) {
  const files = pr.files?.nodes ?? [],
    paths = files.map((f) => f.path);
  const decisions = concerns([...paths, pr.title ?? "", pr.body ?? ""]);
  // Visual paths alone do not require approval for a verified restoration.
  // The reviewer must still stop for actual design or major journey changes.
  const blockingDecisions = decisions.filter(
    (d) => d !== "Visual and UX review for possible changes to appearance or interaction"
  );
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
    !files.length ||
    files.length > 8 ||
    files.some(
      (f) =>
        !(isScopedPath(pr.number, f.path)
          ? ["MODIFIED", "ADDED"].includes(f.changeType)
          : f.changeType === "MODIFIED" && eligiblePath.test(f.path)) ||
        /http|server|repository|middleware|client|api-key|security|catalog|admin/i.test(f.path)
    ) ||
    files.reduce((n, f) => n + f.additions + f.deletions, 0) > 240
  )
    reasons.push("outside automatic edit scope");
  if (blockingDecisions.length) reasons.push("check decision scope");
  if (attempts >= 2) reasons.push("two repair commits reached");
  if (!/^TST-\d+\b/.test(pr.title ?? "")) reasons.push("missing primary Linear issue");
  if (status !== "FAILURE" && !(status === "SUCCESS" && unresolved))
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

// Explicitly reviewed mixed PRs may repair one routine frontend or test target.
export function assessMixedTarget(pr, plan) {
  const review = assess(pr);
  const target = pr.files.nodes.find((file) => file.path === plan.path);
  const proof = plan.scopeReview;
  if (
    !target ||
    !isScopedPath(pr.number, target.path) ||
    !["MODIFIED", "ADDED"].includes(target.changeType) ||
    /http|server|repository|middleware|client|api-key|security|catalog|admin/i.test(target.path) ||
    !proof ||
    proof.head !== review.head ||
    proof.unrelatedDecisionsReviewed !== true ||
    proof.routineRestoration !== true ||
    !["SUCCESS", "FAILURE"].includes(review.ci)
  )
    return false;
  const permittedReasons = new Set([
    "outside automatic edit scope",
    "check decision scope",
    "no actionable CI or review failure"
  ]);
  return review.reasons.every((reason) => permittedReasons.has(reason));
}

// Only one exact, small replacement in an already modified source file. Never execute PR code.
export function replacement(pr, plan, original, mixedScope = false) {
  const review = assess(pr);
  if (
    (!review.canRepair && !(mixedScope && assessMixedTarget(pr, plan))) ||
    review.key !== plan.key ||
    plan.number !== pr.number
  )
    throw Error("Not eligible or review is stale");
  const { path, before, after, failure } = plan;
  if (
    !pr.files.nodes.some((f) => f.path === path) ||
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
