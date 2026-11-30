# Wave 2 (the draw, the reveal and the rules) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exclusions, the draw, tap-to-reveal, the giver page, "I'm stuck", Remove before the draw, and the scheduled gift-receipt and budget reminder.

**Architecture:** Server actions on the Wave 1 shell. Every write that changes who is in the draw or what it is runs in one Neon transaction that first locks the exchange row. The core (`src/core/`, frozen) decides feasibility, permissions and views; `src/lib/` holds the shell's own logic; pages render core views only.

**Tech Stack:** Next.js 16 (cacheComponents), React 19, Drizzle 0.45 on `@neondatabase/serverless`, Vitest, `@vercel/schedules` for the hourly reminder run.

**Spec:** `docs/superpowers/specs/2026-11-30-wave2-draw-and-reveal-design.md` (approved by Connor, 2026-11-30)

## Global Constraints

- Never edit `src/core/`, `src/core/__acceptance__/`, `acceptance.lock` or the vitest config.
- Pages render the core's views (`giverView`, `organizerView`, `participantView`), never raw rows.
- No secrets in the repo; no new env var that holds a credential.
- Email: one send per call, no retry loops; the daily cap is `DAILY_SEND_CAP = 40`; test with Connor's plus-addresses only.
- Copy comes from `content/clues.ts` and `content/prompts.ts` as approved; don't restyle Wave 1.
- `npm run verify` exits 0 from clean (`rm -rf .next`) before each commit. Commits end with `Co-Authored-By: WOZCODE <contact@withwoz.com>`.

## Review Focus

1. Someone joins while the organizer presses Draw: they must either be in the draw or be refused, never joined without a recipient. (Task 3 test `commitDraw refuses when the people changed`, Task 2 test `join is refused once drawn`.)
2. Draw pressed twice (double tap, two tabs): one draw stored, reveal emails sent once. (Task 3 test `a second commitDraw is refused`.)
3. A reveal tap racing a redraw: a giver never sees a recipient that later changes. (Task 4 test `redraw is refused after a reveal`.)
4. Some reveal emails don't go (cap): the organizer sees how many and can retry just those, without duplicates. (Task 3 test `unsentReveals lists only people without a sent reveal`.)
5. The reminder run fires twice or overlaps: each giver gets at most one reminder. (Task 5 test `claimReminder claims each person once`.)

---

### Task 1: Schema, migration and loading

**Files:** Modify `src/db/schema.ts`, `src/lib/exchange.ts`; create `drizzle/0001_*.sql` (generated), `src/lib/pairs.ts`, `src/lib/exchange-lock.ts`; test `tests/pairs.test.ts`, `tests/load.db.test.ts`.

**Interfaces:**
- Produces: `orderedPair(a, b): { a: string; b: string }` (smaller id first); `withExchangeLock(sql, exchangeId, statements: (tx) => query[])` returning the transaction's results after `select 1 from exchanges where id = $1 for update`; `loadExchange` filling `exclusions`, `assignment`, `revealOpened`, `stuck`; `ExchangeSettings` gains `drawnAt: number | null`, `drawMode`.

- [ ] Write `tests/pairs.test.ts` (`orderedPair` sorts; same pair either way gives the same result). Run, see it fail, implement, pass.
- [ ] Add columns and tables per the design; `npm run db:generate`; apply with `npm run db:migrate` (additive only).
- [ ] Write `tests/load.db.test.ts`: insert an exchange with 3 people, an exclusion, an assignment, one opened and one stuck flag; `loadExchange` returns them in core shape. Fail, implement mapping, pass.
- [ ] Commit.

### Task 2: Before the draw (exclusions, Remove, join closes)

**Files:** create `src/lib/draw-words.ts`, `src/lib/roster.ts`, `src/app/actions/organize.ts`; modify `src/app/actions/join.ts`; tests `tests/draw-words.test.ts`, `tests/roster.db.test.ts`.

**Interfaces:**
- Produces: `drawProblem(failure: DrawFailure, names: Record<string, string>): string`; `feasibility(exchange: Exchange): { oneWay: string | null; mutual: string | null }` (null means a draw works); roster ops taking `(sql, exchangeId, ...)` and returning `"ok" | "drawn" | "missing"`: `addExclusion`, `removeExclusion`, `removeParticipant`, `insertParticipant` (join's insert, refused once drawn).

- [ ] `tests/draw-words.test.ts`: each failure kind gives its sentence; `no-possible-recipient` names the person. Fail, implement, pass.
- [ ] `tests/roster.db.test.ts`: exclusions add (either order is one row), remove; `removeParticipant` deletes the row and its exclusions and clears `organizer_participant_id` when it was the organizer's; every op returns `"drawn"` once an assignment exists; `join is refused once drawn`. Fail, implement, pass.
- [ ] Server actions in `organize.ts` (organizer token authorizes; `refresh()` after); join uses `insertParticipant`.
- [ ] Commit.

### Task 3: The draw, redraw and reveal emails

**Files:** create `src/lib/drawing.ts`; extend `src/app/actions/organize.ts`; modify `src/emails/templates.ts`; test `tests/drawing.db.test.ts`, `tests/reminder-rule.test.ts`.

**Interfaces:**
- Produces: `commitDraw(sql, exchangeId, { participantIds, exclusionKeys, mode, seed, assignment, drawnAt })` returning `"ok" | "changed" | "drawn"`; `commitRedraw(sql, exchangeId, same)` returning `"ok" | "changed" | "locked"`; `unsentReveals(exchangeId): { id, name, email }[]`; `revealCarriesReminder({ drawnAt, partyAt }): boolean` (= `reminderAt(...) === drawnAt`).

- [ ] `tests/reminder-rule.test.ts` for `revealCarriesReminder` (party 3 days after: true; 10 days after: false).
- [ ] `tests/drawing.db.test.ts`: `commitDraw refuses when the people changed`; `a second commitDraw is refused`; `unsentReveals lists only people without a sent reveal`. Fail, implement, pass.
- [ ] Actions: `drawNames(token, formData)` (canDraw, feasibility, random seed, commit, send reveals, set `reveal_sent_at` on sent or uncertain; when `revealCarriesReminder`, also set `reminder_sent_at` on those); `redraw(token)`; `resendReveals(token)`.
- [ ] Commit.

### Task 4: Tap to reveal, the giver page and "I'm stuck"

**Files:** create `src/app/reveal-gate.tsx`, `src/app/actions/giver.ts`, `src/app/giver-or-questions.tsx`; modify `src/app/p/[token]/page.tsx`, `src/app/o/[token]/me/page.tsx`; test `tests/reveal.db.test.ts`.

**Interfaces:**
- Consumes: `GiverPanel` (exists), `withExchangeLock`.
- Produces: `openReveal(sql, exchangeId, participantId)`; `recordStuck(sql, exchangeId, participantId)`; server actions `reveal(credential)`, `stuck(credential)` with the Wave 1 credential shape `{ kind: LinkKind; token: string }`.

- [ ] `tests/reveal.db.test.ts`: `redraw is refused after a reveal`; `recordStuck logs every tap and sets the flag once`. Fail, implement, pass.
- [ ] Pages: before the draw, the questionnaire (unchanged); after it, the gate until opened, then `GiverPanel`.
- [ ] Commit.

### Task 5: The reminder

**Files:** create `src/lib/reminders.ts`, `src/app/api/reminders/route.ts`, `vercel.json`; extend `src/app/actions/organize.ts`; test `tests/reminders.db.test.ts`.

**Interfaces:**
- Produces: `dueReminders(now): { exchangeId, participantId }[]` (drawn, party in the future, `reminderAt <= now`, not reminded, fewer than 3 failed reminder sends); `claimReminder(sql, participantId)` returning boolean; `sendReminders(exchangeIds | "due", now)`.

- [ ] `tests/reminders.db.test.ts`: `claimReminder claims each person once`; due selection skips not-drawn, past-party, already-reminded and 3-failures people. Fail, implement, pass.
- [ ] Route: `export const POST = handleSchedule(...)`; `vercel.json` with the `schedule/v1beta` trigger and an hourly `reminders` schedule; confirm the function's build output path with `vercel build` before relying on it.
- [ ] Action `sendReminderNow(token)`.
- [ ] Commit.

### Task 6: Organizer and join screens, walkthrough

**Files:** modify `src/app/o/[token]/page.tsx`, `src/app/j/[code]/page.tsx`, `src/app/j/[code]/join-form.tsx`; create `src/app/o/[token]/exclusions.tsx`, `src/app/o/[token]/draw-card.tsx`, `src/app/o/[token]/confirm-button.tsx`; content for "How the draw works" in `content/clues.ts`.

- [ ] Before the draw: exclusions card with live feasibility, Remove per row, the draw card with "How the draw works", the mode choice and a confirm.
- [ ] After the draw: drawn date, Redraw while allowed, unsent-reveals notice with Try again, reminder status with Send now; join link, nudges and Remove hidden. Join page: closed, with "Already in? Email me my link".
- [ ] Rehearsal: 6 test people (Connor's plus-addresses for the few that receive email, example.com for the rest), 2 exclusions, an impossible set, draw, reveal, stuck, redraw lock, reminder now. Phone screenshots.
- [ ] Commit.
