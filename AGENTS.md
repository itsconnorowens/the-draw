# AGENTS.md

Every agent working here reads [`CLAUDE.md`](CLAUDE.md) first: it is the single source of truth for
this repo's rules. The five most likely to bite:

1. The acceptance suite (`src/core/__acceptance__/`, `src/core/contract.ts`, `src/core/index.ts`) is
   frozen. Never edit it to make code pass.
2. `src/core/` is pure: no React, Next, Node built-ins, database, `Math.random` or `Date.now`.
3. The repo is public: no secrets, ever.
4. Never touch the sibling repo `~/dev/orchestrator`.
5. `npm run verify` exits 0 before every commit.

The core rules in plain English are in [`SPEC.md`](SPEC.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
