// Keep rule IDs stable so review comments and regression tests remain searchable.
/** @param {string} message
 * @param {(report: (node: any) => void, source: import("eslint").SourceCode) => import("eslint").Rule.RuleListener} inspect
 * @returns {import("eslint").Rule.RuleModule} */
export function standard(message, inspect) {
  return {
    meta: { type: "problem", schema: [], messages: { violation: message } },
    create(context) {
      return inspect(
        (node) => context.report({ node, messageId: "violation" }),
        context.sourceCode
      );
    }
  };
}

function property(node) {
  return node.computed ? node.property.value : node.property.name;
}

const safeLog = standard(
  "TASTE001 Use the typed event adapter in events.ts. Never log credentials, raw errors, requests or locations.",
  (report, source) => ({
    "Program:exit"() {
      for (const scope of source.scopeManager.scopes) {
        for (const { identifier: id, resolved } of scope.references) {
          if (resolved?.defs.length) continue;
          if (id.name === "console") report(id);
          const member = id.parent;
          if (member.type !== "MemberExpression" || member.object !== id) continue;
          if (id.name === "globalThis" && property(member) === "console") report(member);
          if (id.name === "process" && ["stdout", "stderr"].includes(property(member)))
            report(member);
        }
      }
    },
    ImportDeclaration(node) {
      if (["node:console", "console"].includes(node.source.value)) report(node);
    }
  })
);

const prismaAdapter = standard(
  "TASTE002 Use a repository interface here. Keep Prisma in prisma-*-repository.ts (ADR 0009).",
  (report) => {
    function check(node) {
      if (node.source?.value === "@prisma/client") report(node);
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      CallExpression(node) {
        if (node.callee.name === "require" && node.arguments[0]?.value === "@prisma/client")
          report(node);
      }
    };
  }
);

export default { rules: { "safe-log": safeLog, "prisma-adapter": prismaAdapter } };
