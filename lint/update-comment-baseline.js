import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const lintDir = path.dirname(fileURLToPath(import.meta.url));
const baselinePath = path.join(lintDir, "comment-baseline.json");
const init = process.argv.includes("--init");

const workDir = mkdtempSync(path.join(tmpdir(), "comment-ratchet-"));
const reportPath = path.join(workDir, "counts.jsonl");
writeFileSync(reportPath, "");
spawnSync("pnpm", ["exec", "vp", "lint", "--format", "json"], {
  cwd: path.dirname(lintDir),
  env: { ...process.env, COMMENT_RATCHET_REPORT: reportPath },
  stdio: "ignore",
});
const counts = new Map(
  readFileSync(reportPath, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .map(({ file, count }) => [file, count]),
);
rmSync(workDir, { recursive: true, force: true });
if (counts.size === 0) {
  console.error("The lint run reported no files; the baseline was left unchanged.");
  process.exit(1);
}

const old = init ? {} : JSON.parse(readFileSync(baselinePath, "utf8"));
const next = {};
const raised = [];
for (const [file, count] of [...counts].sort(([a], [b]) => a.localeCompare(b))) {
  if (count === 0) continue;
  const allowed = old[file] ?? 0;
  if (!init && count > allowed) {
    raised.push(`${file}: ${count} comments, baseline ${allowed}`);
    if (allowed > 0) next[file] = allowed;
    continue;
  }
  next[file] = count;
}
writeFileSync(baselinePath, `${JSON.stringify(next, null, 2)}\n`);

const total = Object.values(next).reduce((sum, n) => sum + n, 0);
console.log(`Baseline: ${total} comments in ${Object.keys(next).length} files.`);
if (raised.length > 0) {
  console.error("Not raised (the ratchet only tightens; delete these comments):");
  for (const line of raised) console.error(`  ${line}`);
  process.exit(1);
}
