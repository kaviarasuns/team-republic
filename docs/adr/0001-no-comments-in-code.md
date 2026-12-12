# Code carries no comments; decisions live in ADRs

Comments drift from the code they describe, repeat what the code already says, or explain away a hack that then gets copied. We ban comments in TypeScript and JavaScript with the `team-republic/no-comments` lint rule (`lint/no-comments.js`). A decision that a reader needs and the code cannot show goes into an ADR in this folder. A hack goes into an issue, not a comment. Everything else is made clear by names, types and tests.

The rule allows tool directives only: `/// <reference …>`, `eslint-disable…`/`oxlint-disable…`, `@ts-expect-error`/`@ts-ignore`, `@vite-ignore` and a shebang.

## Consequences

- The ban is a ratchet. `lint/comment-baseline.json` records how many comments each file still has. A file may not go above its count, and when a file drops below its count, the baseline has to be lowered in the same change (`pnpm lint:comments:update`). Counts never go up except by hand, where review sees them.
- `/delete-comment` (`.claude/skills/delete-comment/SKILL.md`) repeats the audit that produced ADRs 0002–0012.
- Shell, CSS, YAML and Dockerfile comments are outside the linter. The audit covers them by hand.
