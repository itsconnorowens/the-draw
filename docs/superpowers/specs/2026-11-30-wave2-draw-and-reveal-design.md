# Wave 2 design: the draw, the reveal and the rules

**Source:** roadmap Wave 2, items 2 to 7 (Orchestrator `docs/strategy/gift-exchange-roadmap.md`, read-only),
plus one addition Connor chose on 2026-11-30. Target: live about Dec 10; the real draw about Dec 11-12.

## Intent

The organizer marks who can't draw whom, presses Draw, and everyone gets an email that names nobody.
Each giver taps to see who they drew, and gets a page of clues with a short guide to reading them, a
fallback when the recipient didn't answer, and an "I'm stuck" button for the hidden wish. A week before
the party, every giver gets the budget and gift-receipt reminder. Nobody, the organizer included, ever
sees who drew whom.

## Decided by Connor

- **The giver-page wording** ("Reading the clues" with three worked examples, the no-answers state,
  "I'm stuck", the reveal and reminder emails): approved as written, 2026-11-30. Recorded in
  `content/clues.ts`.
- **Tap to reveal.** The private link opens on "Your draw is ready" with a "Show me who I drew" button;
  the tap counts as opened, not the page view, so a work-email link scanner can't lock redraws.
- **Remove a person before the draw.** A Remove button (with a confirm) on each row until names are
  drawn. Their links stop working, and their exclusions go with them.
- From the roadmap: one-way by default, mutual pairs selectable; joining closes at the draw; redraw only
  while `canRedraw`; the daily send cap is the abuse guard (Wave 1).

## Approaches considered for the reminder scheduler

1. **Vercel Schedules, static, hourly, private function target** (chosen). One `vercel.json` schedule
   runs `app/api/reminders/route.ts` every hour; it sends each due giver their reminder once. No secret:
   a `schedule/v1beta` trigger makes the function private. The team is on Pro, so jitter is 1 minute and
   a reminder goes out within the hour after `reminderAt`.
2. Resend's scheduled send: queues each email in Orchestrator's shared Resend team days ahead, outside
   our daily cap's accounting, and every change (a redraw, a removed person) would need a cancel.
3. A legacy Cron Job on a public path: needs a `CRON_SECRET`, a new secret Connor would have to approve,
   and leaves the route on the internet.

## The design (calls marked "my call" are Claude's)

- **Data (my call).** Additive migration `0001`: `exchanges` gains `draw_mode`, `draw_seed`, `drawn_at`
  and `assignment` (jsonb, giver to recipient); `participants` gains `reveal_opened_at`, `stuck_at`,
  `reveal_sent_at` and `reminder_sent_at`; new tables `exclusions` (one row per pair, stored with the
  smaller id first) and `stuck_taps` (every "I'm stuck" tap, the log the Wave 3 readout needs); new
  email kinds `reveal` and `reminder`. `loadExchange` fills the core's `exclusions`, `assignment`,
  `revealOpened` and `stuck` from them.
- **One lock per exchange (my call).** Join, Remove, exclusion edits, Draw, Redraw and the reveal tap
  each run in one transaction that first locks the exchange row. So a draw covers exactly the people and
  pairs present when it commits, nobody joins a drawn exchange, and a redraw can't slip past a reveal.
- **Exclusions.** A picker of two people, each shown as name and email, and the list of pairs with
  Remove. Before the draw, the organizer page runs `draw()` with a fixed seed for both modes on every
  render and turns the failure into plain words, naming the person when the core names one. Locked after
  the draw (descoped in the roadmap).
- **The draw.** Manual, any time before the party (`canDraw`; my call that it isn't held to the planned
  draw date). "How the draw works" sits beside the button. The mode is a choice, one-way first. Draw asks
  for a confirm that says how many haven't answered and that joining and answering close. The seed is
  random, stored with the assignment.
- **Reveal emails.** Sent one by one after the draw commits. If some don't go (the cap, a refusal), the
  organizer page shows how many and a "Try again" button for just those. After the draw, "Already in?
  Email me my link" on the join page sends a fresh link (my call: the reveal email with "Here's your link
  again.").
- **Redraw** while `canRedraw`, with a confirm; new seed, no emails (they name nobody and the links stay
  the same).
- **The giver page** renders only `giverView`, behind the tap. Every "I'm stuck" tap is logged; the
  first sets the flag the core reads. The same page serves the organizer's own row at `/o/<token>/me`.
- **The reminder.** Due at `reminderAt({ drawnAt, partyAt })`. The hourly run claims each giver's
  `reminder_sent_at` before sending, so nobody gets two; a refused send releases the claim, and after 3
  refusals for one person it stops trying (no retry loops). "Send the reminder now" on the organizer page
  does the same for everyone not yet reminded. **My call:** when the reminder is due at the draw itself
  (the party is within 7 days of it), the reveal email carries the receipt line and counts as the
  reminder, saving one email per person on the busiest day.
- **Organizer page after the draw** (my call): the join link, nudges and Remove go; it shows when names
  were drawn, Redraw while it's allowed, the reveal-email count if any didn't go, and the reminder's
  status with "Send the reminder now".
- **Restyle-ready.** New screens use shared pieces in `src/app/ui.tsx` (`SectionHeading`, `Label`,
  `AnswerList`, `secondaryButtonClass`) and the theme tokens; copy lives in `content/clues.ts`. No
  restyling of Wave 1.

## Anti-goals

- Any screen or email that shows who drew whom to anyone but that giver.
- Bulk re-sends or retry loops on the shared Resend quota.

## Out of scope

The gift tag (stretch, cut first), editing exclusions after the draw, dropouts after the draw, the keep
check (Wave 3).
