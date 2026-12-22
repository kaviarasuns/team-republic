---
name: delete-comment
description: Audit code comments and remove them: categorise each as Tautology, Stale, Excuse or Decision Record, delete it, file issues for excuses, move decisions into docs/adr/, and tighten the comment ratchet. Use when the user runs /delete-comment, asks to clean up or delete comments, or wants to shrink lint/comment-baseline.json. Takes an optional path to limit the audit.
---

# Delete comments

Comments are banned (docs/adr/0001-no-comments-in-code.md). `team-republic/no-comments` (lint/no-comments.js) enforces it with a ratchet: `lint/comment-baseline.json` lists how many comments each file may still have. This skill pays that baseline down.

## 1. List the comments

Scope is the path the user gave, else every file in `lint/comment-baseline.json`, else the whole repo:

```sh
node .claude/skills/delete-comment/scripts/list-comments.mjs $(git ls-files '*.ts' '*.tsx' '*.js' '*.mjs' | grep -vE '\.gen\.ts$|routeTree\.gen|/drizzle/') > /tmp/comments.json
```

The script parses with TypeScript, skips tool directives, and gives each comment's file, lines, character offsets (`pos`, `endPos`), text and the next code line. Also grep shell, CSS, YAML and Dockerfiles by hand: the linter does not cover them. Leave `.env.example` alone: its comments are setup instructions.

## 2. Categorise every comment

Read each comment with the code around it, and check every claim against the code before you trust it.

| Category | Test | Action |
| --- | --- | --- |
| Tautology | The name, type, signature or the next lines already say it. Includes restating a doc or README. | Delete. |
| Stale | It names code, behaviour, files or numbers that no longer match. Grep each identifier and claim. | Delete. If the code is wrong instead of the comment, say so to the user. |
| Excuse | It justifies a hack: a lint suppression, a magic number, duplicated logic ("keep in step with…"), reliance on undefined ordering, a remount or state workaround. | Delete, and file one issue per hack (title: the fix; body: file:line, the hack, the deleted comment quoted, a proposed fix). Group copies of one hack into one issue. |
| Decision Record | It says *why*, the reason is not visible in code, and a reasonable reader would otherwise "fix" it: a source quirk, a legal or product rule, a platform workaround, a deliberate no. | Move it into an ADR, then delete it. |

Tool directives (`/// <reference>`, `eslint-disable…`, `@ts-expect-error`, shebangs) are not comments: keep them. When an explanation sits above a lint suppression, the explanation is an Excuse.

When a decision comment is mostly useful as usage text (a CLI's usage block), move it into the program's `--help` output, not an ADR: export a `USAGE` string and parse through `parseCli` (apps/api/src/cli.ts), which prints it on `--help` and after a parse error.

Write the full ledger (comment, category, destination) to a scratch file and show the user the counts per category before deleting.

## 3. Write the ADRs

ADRs live in `docs/adr/NNNN-slug.md`, numbered after the highest existing one. Format: a `#` title stating the decision, then a short paragraph of context, the decision and why. Add bullets only for detail a reader needs. Prefer extending an existing ADR on the same topic (ingest, ECI layouts, party identity, data model, photos, affidavits, map UI, symbols, outbound requests, platform workarounds, test fixtures) over making a new one. Never copy a comment that a README section already covers.

## 4. Delete

Delete by the offsets from step 1, working backwards through each file so earlier offsets stay valid. Remove the whole line when it holds only the comment, and the `{ }` around a JSX comment. Then:

```sh
pnpm exec vp fmt
pnpm exec vp lint
pnpm -r typecheck
pnpm -r test
```

## 5. Tighten the ratchet

```sh
pnpm lint:comments:update
```

It lowers each file's count to what is left and drops files at zero. It never raises a count; if it reports a file over its baseline, delete that comment instead. Commit the baseline with the deletions.

## 6. Report

Tell the user: counts per category, ADRs created or extended, issues filed (with links), comments left under the ratchet and why, and lines removed (`git diff --shortstat`).
