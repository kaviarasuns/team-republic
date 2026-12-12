import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.cwd(), "package.json"));
const ts = require("typescript");

const DIRECTIVE =
  /^(?:\/\/\/\s*<reference\s|\/[/*]\s*(?:eslint|oxlint)-(?:disable|enable)|\/[/*]\s*@ts-(?:expect-error|ignore|nocheck)|\/[/*]\s*@vite-ignore)/;

const scriptKind = (file) =>
  file.endsWith(".tsx") || file.endsWith(".jsx")
    ? ts.ScriptKind.TSX
    : file.endsWith(".js") || file.endsWith(".mjs")
      ? ts.ScriptKind.JS
      : ts.ScriptKind.TS;

const commentsOf = (file) => {
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file));
  const found = new Map();
  const line = (pos) => source.getLineAndCharacterOfPosition(pos).line + 1;
  const add = (ranges) => {
    for (const range of ranges ?? []) {
      if (found.has(range.pos)) continue;
      const body = text.slice(range.pos, range.end);
      if (DIRECTIVE.test(body)) continue;
      found.set(range.pos, {
        file,
        start: line(range.pos),
        end: line(range.end),
        pos: range.pos,
        endPos: range.end,
        text: body,
        next: (text.split("\n")[line(range.end)] ?? "").trim(),
      });
    }
  };
  const visit = (node) => {
    add(ts.getLeadingCommentRanges(text, node.pos));
    add(ts.getTrailingCommentRanges(text, node.end));
    node.getChildren(source).forEach(visit);
  };
  visit(source);
  for (const match of text.matchAll(/\{\s*(\/\*[\s\S]*?\*\/)\s*\}/g)) {
    const pos = match.index + match[0].indexOf("/*");
    add([{ pos, end: pos + match[1].length }]);
  }
  return [...found.values()].sort((a, b) => a.pos - b.pos);
};

const files = process.argv.slice(2);
const all = files.flatMap(commentsOf);
const lines = all.reduce((sum, c) => sum + c.end - c.start + 1, 0);
process.stdout.write(`${JSON.stringify({ comments: all.length, lines, items: all }, null, 1)}\n`);
