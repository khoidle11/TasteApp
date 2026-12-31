import { readFileSync, writeFileSync, realpathSync, lstatSync } from "node:fs";
import { resolve, sep } from "node:path";
import { isScopedPath } from "../review-loop/policy.mjs";

const { plan } = JSON.parse(readFileSync("selection/selected.json", "utf8"));
if (
  !plan ||
  (!isScopedPath(plan.number, plan.path) &&
    !/^apps\/api\/src\/[a-zA-Z0-9_/-]+\.ts$/.test(plan.path))
)
  throw Error("Invalid path");
const root = realpathSync("candidate");
const target = resolve(root, plan.path);
if (
  !target.startsWith(root + sep) ||
  !lstatSync(target).isFile() ||
  realpathSync(target) !== target
)
  throw Error("Unsafe target");
const original = readFileSync(target, "utf8");
if (!plan.before || original.split(plan.before).length !== 2) throw Error("Ambiguous replacement");
writeFileSync(
  target,
  original.replace(plan.before, () => plan.after)
);
