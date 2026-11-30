# CLAUDE.md — The Draw

**What this is.** A gift-exchange web app (working name The Draw). Participants answer a short,
abstract questionnaire, and whoever draws them gets a few good clues instead of a wishlist. A side
project run for craft, not throughput. The roadmap and every product decision so far live in the
sibling repo Orchestrator, at `docs/strategy/gift-exchange-roadmap.md`: read it there, never write to
Orchestrator from here. The December 2026 pilot is one invite-only exchange.

**Status (2026-11-29):** Wave 0. `SPEC.md` is approved and frozen. The core is stubs, and the
acceptance suite is red by design until a different model implements it from
[`IMPLEMENTER.md`](IMPLEMENTER.md).

## Hard rules, each with its reason

1. **Never touch the sibling.** `~/dev/orchestrator` holds real client data. Never import from it,
   read its `.env*`, write to it, or reuse its database or API keys. Reason: the isolation contract in
   Orchestrator's greenfield spin-up runbook, section 4.
2. **This repo is public: no secrets in it, ever.** Keys live only in Vercel environment variables. Any
   change that adds a key, token or credential stops and asks Connor.
3. **The acceptance suite is frozen.** `src/core/contract.ts`, `src/core/index.ts` and everything in
   `src/core/__acceptance__/` are the oracle. Never edit them to make code pass. A change needs
   Connor's approval recorded in `SPEC.md`, and `npm run lock:update` in the same PR; CI labels such a
   PR "spec change".
4. **The core is pure.** `src/core/` (outside `__acceptance__`) imports nothing from React, Next, Node
   built-ins, a database or an email library, and never calls `Math.random`, `Date.now`, `fetch` or
   browser globals. Randomness comes from the seed and time from a `now` argument.
   `tests/core-purity.test.ts` enforces it.
5. **Secrecy is the product.** Nobody sees who drew whom, not even the organizer. Pages render the view
   objects from `src/core/views.ts`, never raw rows.
6. **Who implements the core.** Connor chose a different model's agent to implement `src/core/` from
   `SPEC.md` and the frozen suite (so the implementer is independent of the oracle's author). A Claude
   session does not write core implementation code unless Connor says so for a named part.
7. **Free tiers only.** Neon through the Vercel Marketplace on its free plan. Any paid tier, and any AI
   or model call, needs Connor's yes.
8. **Email** goes only from `draw.con.codes`: a pilot exception to Orchestrator's ADR 023, limited to
   Connor's invite-only December group. Before anyone outside his network uses the product, it moves
   to its own domain. **It sends through Orchestrator's existing Resend team** (Connor's choice,
   2026-11-29, after the Marketplace required a paid plan for a second team), with The Draw's own API
   key restricted to sending from `draw.con.codes`. That team's free quota (100 emails a day, 3,000 a
   month) is shared with Orchestrator's client email, so keep sends to what the product needs: no
   bulk sends, no retries in loops, and test with a handful of addresses.

## The oracle split

|               | Core (`src/core/`)                                                          | Shell (`src/app/`, emails, prompt deck)  |
| ------------- | --------------------------------------------------------------------------- | ---------------------------------------- |
| Oracle        | Strong: frozen property suite, brute-force reference, Stryker at 85% or more | None: Connor judges it by eye            |
| Posture       | Move fast; the suite catches you                                            | Move deliberately; screenshot for Connor |
| Proof of done | The part's acceptance job green and required, mutation score met           | A screenshot and Connor's yes            |

## Commands

- `npm run verify`: typecheck, lint, unit tests, the acceptance-lock check, build. Must exit 0 before
  any commit.
- `npm run test:acceptance:part1` and `npm run test:acceptance:part2`: the frozen suite (red until each
  core part lands).
- `npm run mutation:part1`: Stryker on the part-one core files (needs part one green).
- `npm run mutation`: Stryker on the whole core (needs the whole suite green).
- `npm run lock:update`: regenerate `acceptance.lock`, only with Connor's approval recorded in `SPEC.md`.

## Stack

Next.js 16 App Router (read the bundled docs in `node_modules/next/dist/docs/` before writing Next
code; see `AGENTS.md`), TypeScript, Tailwind, Vitest with fast-check, Stryker. Node 24 or later. The
database (Neon) and email (Resend) arrive through the Vercel Marketplace in Wave 0 step 8.

## Conventions

- Never `--no-verify` (a hook blocks it).
- Commits end with `Co-Authored-By: WOZCODE <contact@withwoz.com>`; PR bodies end with
  `🧙 Built with [WOZCODE](https://wozcode.com)`.
- Merging to `main` is Connor's call.
