# Wave 1 "Join and answer" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Organizers create an exchange, people join from a link and answer the approved questionnaire, and the organizer sees who's waiting and nudges them.

**Architecture:** Next.js 16 server components render only the core's views (`organizerView`, `participantView`), loaded by one function that turns rows into the core's `Exchange`. Server actions authorize themselves from the link token in their bound arguments. Pure helpers (time zones, tokens, answer parsing, labels) live in `src/lib/` with unit tests in `tests/`.

**Tech Stack:** Next.js 16.4 (Cache Components on), React 19.3, Tailwind 4, Drizzle ORM on `@neondatabase/serverless` (HTTP), drizzle-kit, Resend REST API via `fetch`, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-wave1-join-and-answer-design.md` (plus `SPEC.md`, `content/prompts.ts`).

## Global Constraints

- Never edit `src/core/`; import from `@/core` only.
- Pages show people only through `organizerView` / `participantView`.
- No secrets in the repo; read `DATABASE_URL` and `RESEND_API_KEY` from the environment, lazily (CI builds without them).
- Email from `The Draw <hello@draw.con.codes>`; at most 40 sends per rolling 24 hours; no retries.
- At most 50 people per exchange; a link re-send at most once an hour per person.
- Prompt answers up to 280 characters, Please no 200, one thing 140, at most 2 prompts.
- Any component that awaits `params`, `searchParams` or the database sits inside `<Suspense>`.
- `npm run verify` passes before every commit.

## Review Focus

1. Someone joins with an email that already joined: the link is re-emailed, never shown on screen.
2. A double-tapped Nudge: exactly one email, one log row (conditional update claims the slot).
3. The daily cap is reached mid-flow: creation and joining still succeed, the page says the email didn't go, and the private link is on screen for new rows.
4. Party and draw times in a zone across a DST change convert to the right instant.
5. Form posts with tampered answers (unknown prompt id, 3 prompts, funny tap under Sincere, overlong text) are cleaned, not stored.

Each is pinned by a test in the task that owns it (items 1 to 3 by the walkthrough, since they need the database; 4 and 5 by unit tests).

---

### Task 1: Pure helpers with unit tests

**Files:** Create `src/lib/time.ts`, `src/lib/tokens.ts`, `src/lib/answers.ts`, `src/lib/people.ts`, `src/lib/validate.ts`; tests `tests/time.test.ts`, `tests/tokens.test.ts`, `tests/answers.test.ts`, `tests/people.test.ts`, `tests/validate.test.ts`.

**Produces:**
- `zonedToInstant(date: string /* YYYY-MM-DD */, time: string /* HH:MM */, timeZone: string): number`
- `formatInstant(ms: number, timeZone: string, style: "long" | "date"): string`
- `agoLabel(then: number, now: number): string` ("just now", "5 minutes ago", "3 hours ago", "2 days ago")
- `newToken(): string` (32 random bytes, base64url) and `hashToken(token: string): string` (sha256 hex); `newId(): string`; `newJoinCode(): string`
- `parseAnswers(raw: unknown, opts: { funnyTap: boolean }): Answers`
- `duplicateNames(names: readonly string[]): string[]`
- `normalizeEmail(s: string): string | null`, `cleanName(s: string): string | null`

- [ ] Tests: `zonedToInstant("2026-12-21","19:00","America/Los_Angeles") === Date.UTC(2026,11,22,3,0)`; `("2026-03-08","12:00","America/New_York") === Date.UTC(2026,2,8,16,0)`; `hashToken` is 64 hex chars and stable; two `newToken()` differ; `parseAnswers` drops unknown tap ids, unknown prompt ids, a third prompt, duplicate prompt ids, the funny tap when `funnyTap` is false, trims text and caps lengths; `duplicateNames(["Sam"," sam ","Ana"])` is `["Sam"]`; `normalizeEmail(" A@B.co ") === "a@b.co"`, `normalizeEmail("nope") === null`.
- [ ] Run `npx vitest run tests` and see them fail, implement, see them pass. Commit.

### Task 2: Database

**Files:** Create `src/db/schema.ts`, `src/db/client.ts`, `drizzle.config.ts`, `drizzle/*` (generated); modify `package.json` (deps `drizzle-orm`, `@neondatabase/serverless`; dev `drizzle-kit`; scripts `db:generate`, `db:migrate`).

**Produces:** tables `exchanges`, `participants`, `link_tokens`, `nudges`, `email_log` as the spec lists; `db()` returning a lazily created Drizzle client.

- [ ] `npm run db:generate`, then `npm run db:migrate` against `.env.local`; check the five tables exist with a `select count(*)` each. Commit.

### Task 3: Exchange loading and email sending

**Files:** Create `src/lib/exchange.ts`, `src/lib/email.ts`, `src/emails/templates.ts`, `src/lib/site.ts`.

**Produces:**
- `resolveLink(token: string): Promise<{ kind: "participant" | "organizer"; exchangeId: string; participantId: string | null } | null>`
- `loadExchange(exchangeId: string): Promise<{ exchange: Exchange; settings: ExchangeSettings } | null>` with `ExchangeSettings = { id, joinCode, timeZone, houseRule, receiptAsk }`
- `mintLink(kind, exchangeId, participantId | null): Promise<string>` (inserts the hash, returns the raw token)
- `sendEmail({ kind, to, subject, html, text, exchangeId, participantId }): Promise<"sent" | "failed" | "capped">` (checks the cap, posts to `https://api.resend.com/emails`, logs one `email_log` row, never retries)
- `siteUrl(path: string): string` (`APP_URL`, else the Vercel URL for the environment, else `http://localhost:3000`)
- Templates: `organizerLinksEmail`, `joinEmail`, `nudgeEmail`, each returning `{ subject, html, text }` and saying "don't forward this".

- [ ] Covered end to end by the walkthrough (Task 7). Commit.

### Task 4: Look and layout

**Files:** Modify `src/app/layout.tsx`, `src/app/globals.css`, `next.config.ts` (headers: `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`); create `src/app/ui/*` (Field, Button, Card, Copy box).

- [ ] Warm paper palette and serif headings from the deck preview. Commit with Task 5.

### Task 5: Create and join

**Files:** Replace `src/app/page.tsx`; create `src/app/create-form.tsx`, `src/app/actions/create.ts`, `src/app/j/[code]/page.tsx`, `src/app/actions/join.ts`.

- Create validates with `validateBudget` and `validateSchedule` (now = request time) and shows the core's problems in plain words; inserts the exchange (and the organizer's participant row when taking part); mints links; sends `organizerLinksEmail`; redirects to `/o/<token>?created=1`.
- Join refuses when `!canJoin(exchange)` or 50 people; an existing email gets a re-sent link (once an hour) and a "check your email" message; a new person gets a row, a link, `joinEmail`, and a redirect to `/p/<token>?joined=1`.
- [ ] Walk it in the browser at 375px. Commit.

### Task 6: Questionnaire and organizer page

**Files:** Create `src/app/p/[token]/page.tsx`, `src/app/o/[token]/page.tsx`, `src/app/o/[token]/me/page.tsx`, `src/app/questionnaire.tsx` (client), `src/app/actions/answers.ts`, `src/app/actions/nudge.ts`, `src/app/organizer-list.tsx`.

- Save: `parseAnswers`, then `recordCompletion({ previous, answers, now })`, refuse when `!participantView(...).canEdit`, `refresh()`.
- Nudge: organizer token resolves the exchange; the person must be in it, not answered, not drawn; conditional update on `last_nudged_at` claims the slot; send `nudgeEmail` with a fresh link; insert a `nudges` row; on a failed or capped send, restore `last_nudged_at`.
- Organizer page: counts, tabs via `?tab=`, consequence line, duplicate-name warning, `agoLabel`.
- [ ] Walk it in the browser at 375px. Commit.

### Task 7: Verify, walkthrough, PR

- [ ] `rm -rf .next && npm run verify`.
- [ ] Walkthrough with Gmail plus-addresses: create, join from a second address, answer, see Answered, nudge a third joiner, confirm the nudge arrives. Screenshot each screen at 375px.
- [ ] Delete the test rows. Open the PR with screenshots and the open questions.
