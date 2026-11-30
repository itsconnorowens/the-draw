# Brief for the core implementer

You are implementing the core of The Draw, a gift-exchange web app, against a frozen acceptance suite.
You are a different model from the one that wrote the spec and the tests. That independence is the
point of this setup, so work from these files alone:

- `SPEC.md`: the rules in plain English (approved by the product owner).
- `src/core/contract.ts`: the types and function signatures.
- `src/core/__acceptance__/`: the tests, plus a brute-force reference you may read.
- `CLAUDE.md`: the repo's rules.

## Part one (due about Dec 4): budget, schedule, completion, views

Implement `src/core/budget.ts`, `src/core/schedule.ts`, `src/core/completion.ts` and
`src/core/views.ts` (SPEC.md rules 1-20). Leave `src/core/draw.ts` as it is.

Done means all of:

1. `npm run test:acceptance:part1` passes.
2. `npm run verify` passes.
3. `npm run mutation:part1` reports a mutation score of 85% or more.
4. A pull request to `main`, titled `feat(core): part one (budget, schedule, completion, views)`. Its
   body gives the three results above and lists every place where SPEC.md seemed ambiguous or a test
   seemed wrong.

## Part two (due about Dec 10): the draw

Implement `src/core/draw.ts` (SPEC.md rules 21-33), after part one has merged.

Done means: `npm run test:acceptance` (the whole suite) passes, `npm run verify` passes, and
`npm run mutation` reports 85% or more, in a pull request titled `feat(core): part two (the draw)`,
with the same report in its body.

## Rules

- **Never edit the frozen files:** `src/core/contract.ts`, `src/core/index.ts`, anything under
  `src/core/__acceptance__/`, `stryker*.json`, `vitest*.ts`, or `scripts/acceptance-lock.ts`. CI's lock
  check fails if you do. If a test or a rule looks wrong, say so in the pull request instead.
- **The core is pure.** No imports from React, Next, Node built-ins, databases or email libraries. No
  `Math.random`, `Date.now`, `new Date()`, `fetch`, `process` or browser globals. Randomness comes
  from the input's seed (write a small seeded generator); time always comes in as an argument.
- **No new dependencies.**
- Work only inside `src/core/` (the four or five implementation files).
- This repository is public: never commit a secret.

## For Connor: starting the agent

1. In Cursor, start a background agent on `itsconnorowens/the-draw`, branch `main`, with this prompt:
   "Read IMPLEMENTER.md and do Part one." (Cursor's GitHub app needs access to this repository.)
2. **Pick a non-Claude model explicitly**, and check the model shown in the agent's details before it
   starts. Connor chose this on 2026-11-29 so the implementer is independent of the spec's author; a
   Claude model would quietly break that.
3. Review and merge its pull request when CI is green. Then flip `acceptance-part1` and
   `mutation-part1` in `.github/workflows/verify.yml` from allowed-to-fail to required (a Claude
   session can do that edit). Repeat with "do Part two".
