import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { definePlugin, defineRule } from "vite-plus/lint/plugins";

const lintDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.dirname(lintDir);
const baselinePath = path.join(lintDir, "comment-baseline.json");
const UPDATE_COMMAND = "pnpm lint:comments:update";

const DIRECTIVE =
  /^(?:\/\s*<reference\s|\s*(?:eslint|oxlint)-(?:disable|enable)|\s*@ts-(?:expect-error|ignore|nocheck)|\s*@vite-ignore|\s*#!)/;

let baseline;
const loadBaseline = () => {
  baseline ??= JSON.parse(readFileSync(baselinePath, "utf8"));
  return baseline;
};

const isDirective = (comment) => DIRECTIVE.test(comment.value);

const noComments = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Ban comments; see docs/adr/0001-no-comments-in-code.md." },
    messages: {
      banned:
        "Comments are banned (docs/adr/0001-no-comments-in-code.md). Make the code say it, move a decision into docs/adr/, or file an issue for a hack.",
      overBaseline:
        "This file has {{count}} comments; lint/comment-baseline.json allows {{allowed}}. Comments are banned (docs/adr/0001-no-comments-in-code.md): remove the new one.",
      staleBaseline:
        "This file has {{count}} comments but lint/comment-baseline.json still allows {{allowed}}. Tighten the ratchet: run `{{command}}`.",
    },
  },
  create(context) {
    return {
      Program(node) {
        const comments = context.sourceCode.getAllComments().filter((c) => !isDirective(c));
        const file = path.relative(repoRoot, context.filename).split(path.sep).join("/");
        const allowed = loadBaseline()[file] ?? 0;
        const count = comments.length;

        if (process.env.COMMENT_RATCHET_REPORT) {
          appendFileSync(
            process.env.COMMENT_RATCHET_REPORT,
            `${JSON.stringify({ file, count })}\n`,
          );
        }

        if (count > allowed) {
          const data = { count: String(count), allowed: String(allowed) };
          for (const comment of comments) {
            context.report({
              loc: comment.loc,
              messageId: allowed === 0 ? "banned" : "overBaseline",
              data,
            });
          }
        } else if (count < allowed) {
          context.report({
            node,
            messageId: "staleBaseline",
            data: { count: String(count), allowed: String(allowed), command: UPDATE_COMMAND },
          });
        }
      },
    };
  },
});

export default definePlugin({
  meta: { name: "team-republic" },
  rules: { "no-comments": noComments },
});
