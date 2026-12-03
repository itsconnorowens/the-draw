# SPEC — the core of The Draw

> **Status: APPROVED by Connor, 2026-11-29** (see [Approval record](#approval-record)). Frozen: a change
> needs his recorded approval and a "spec change" PR.

This is the plain-English form of the frozen acceptance suite. The machine-checked form is
`src/core/contract.ts` (types and function signatures) plus `src/core/__acceptance__/` (the tests and a
brute-force reference). If this file and the suite disagree, that is a defect to raise with Connor, not
to settle by editing the suite.

## Who builds what

- Claude wrote this spec, the contract and the suite (2026-11-29).
- A different model's agent implements `src/core/budget.ts`, `schedule.ts`, `completion.ts`, `views.ts`
  and `draw.ts`, from this file, the contract and the suite alone. (Connor, 2026-11-29, chose "a
  different model", so the implementer is independent of the oracle's author.)
- One exception: a Claude session implemented the giver view's `hasOneWish` in `views.ts` (Connor,
  2026-12-03; see the [approval record](#approval-record)).
- **Part one** (budget, schedule, completion, views) is due about Dec 4. **Part two** (the draw) is due
  about Dec 10.
- The implementer never edits `contract.ts`, `index.ts` or anything in `__acceptance__/`.

Times are milliseconds since the epoch. `DAY` is 86,400,000. The pages convert the organizer's dates
and time zone into these instants; the core never reads a clock.

## Part one

### Budget: `validateBudget(budget)`

Returns a list of problems; an empty list means valid. US dollars, whole dollars only, in the pilot.

1. If min or max is not a finite number, the result is exactly `["not-a-number"]`.
2. Otherwise the problems, in this order and each at most once: `"not-whole-dollars"` if either is not
   a whole number; `"negative"` if either is below 0; `"min-above-max"` if min is greater than max.
3. Min equal to max is allowed, and so is 0.

### Schedule

4. `validateSchedule({ now, partyAt, drawAt })` returns, in this order: `"party-in-past"` if partyAt ≤
   now; `"draw-in-past"` if drawAt < now; `"draw-not-before-party"` if drawAt ≥ partyAt. A draw
   planned for exactly now is allowed.
5. `canDraw({ now, partyAt, drawn })` is true only when not yet drawn and now < partyAt. A draw on or
   after the party is refused.
6. `canJoin(exchange)` is true only before the draw. Joining closes at the moment of the draw.
7. `canRedraw(exchange)` is true only when a draw exists and nobody has opened their reveal.
8. `canNudge({ lastNudgedAt, now })` is true when the person was never nudged, or at least one day has
   passed since the last nudge.
9. `reminderAt({ drawnAt, partyAt })` is the later of partyAt minus 7 days and drawnAt. This is when
   the gift-receipt and budget reminder goes out.
10. `keepCheckSendAt(partyAt)` is partyAt plus 1 day. `keepCheckCloseAt(partyAt)` is partyAt plus 6
    days.

### Completion

11. `isComplete(answers)` is true when answers exist and at least one prompt answer has text that is
    not blank after trimming. Taps alone don't count.
12. `recordCompletion({ previous, answers, now })` returns `previous` when it is not null: the first
    completion time is never overwritten. Otherwise it returns `now` if the answers are complete, else
    null.

### Views: what each person may see

13. `giverView(exchange, viewerId)` is null before the draw, and for someone not in the exchange.
    Otherwise it describes the viewer's recipient: their name; whether they answered (rule 11); their
    tap choices, leaving out "not-sure"; their prompt answers, leaving out blank ones; their "please
    no" line; plus the exchange name, the party time and the budget.
14. The giver view's `oneWish` is null until the viewer has tapped "I'm stuck". After that it is the
    recipient's one wish, or "" when they left it blank or didn't answer. Its `hasOneWish` is known
    before the tap: true when the recipient's one wish has text that is not blank after trimming
    (whatever their prompt answers), false when they left it blank or didn't answer. So the page can
    offer "Still stuck?" only when there is a wish behind it.
15. **The giver view depends on nothing else.** Changing the name, email or answers of anyone other
    than the recipient (the viewer included), who gives to whom (apart from the viewer's own
    recipient), anyone else's "I'm stuck" flag, anyone's opened flag, nudges, completion times, or
    keep-check answers leaves it exactly the same. So does changing the text of the recipient's one
    wish while the viewer hasn't tapped "I'm stuck", as long as it stays blank or stays non-blank
    (rule 14's `hasOneWish`).
16. `organizerView(exchange, now)` shows the exchange name, party and draw times, budget, whether the
    draw happened, `canRedraw` (rule 7), counts (joined, answered, waiting), and for each person in
    join order: id, name, email, whether they answered (rule 11), first completion time, last nudge
    time, and `canNudge` (rule 8). Its `keepTotals` is `keepTotals(exchange, now)` (rule 18).
17. **The organizer view never reveals the draw or anyone's answers.** Changing who gives to whom, any
    answer text or tap (while keeping who has answered), anyone's "I'm stuck" flag, or keep-check
    answers before the check closes leaves it exactly the same. No answer text appears anywhere in it.
18. `keepTotals(exchange, now)` is null before `keepCheckCloseAt(partyAt)`. From then on: `responded`
    is the number of people with a keep answer; there is a count for each keep answer (yes, regifting,
    not sure) and each organize answer (yes, maybe, no); **any count of 0 or 1 is reported as
    "fewer-than-2"**, `responded` included. Moving answers between people leaves the totals the same.
19. `participantView(exchange, viewerId)` is null for someone not in the exchange. Otherwise it shows
    the viewer's own name, email and answers (one wish included), whether they answered, whether the
    draw happened, and `canEdit` (true only before the draw). It depends on nothing about anyone else
    or about who gives to whom.
20. Connor, as developer, can read individual rows in the database. The views govern what the product
    shows; they are not a promise about the database.

## Part two: the draw, `draw(input)`

The input: participants (ids, in join order), exclusions (pairs who must never draw each other, in
either direction), mode (`"one-way"` or `"mutual-pairs"`), and a seed (any string).

21. Fewer than 3 participants: failure `"too-few-participants"` (with minimum 3 and the actual count).
22. A repeated id: `"duplicate-participant"`, naming the first repeat in join order.
23. An exclusion naming someone not in the list: `"unknown-participant"`, naming the first such id,
    taking exclusions in order and `a` before `b`.
24. An exclusion of someone with themselves is ignored.
25. Someone with no allowed recipient (everyone else is excluded for them):
    `"no-possible-recipient"`, naming the first such person in join order.
26. Otherwise, if no valid draw exists: `"mutual-pairs-impossible"` when the mode is mutual pairs and a
    one-way draw would work; otherwise `"impossible"`.
27. A valid draw: everyone gives exactly once and receives exactly once; nobody draws themselves; no
    excluded pair is matched in either direction.
28. One-way mode: two people may happen to draw each other. (Connor, 2026-11-29: "not pairs" means not
    mutual-pairs mode.)
29. Mutual-pairs mode: everyone is in a mutual pair (A gives to B and B gives to A), except exactly one
    trio (A to B, B to C, C to A) when the count is odd.
30. **Never a false failure.** If a valid draw exists, `draw` returns one. This is checked against a
    brute-force reference for up to 8 people, plus fixed cases at 9 and 10 people (rings, where each
    person may only draw a neighbour).
31. The same input and seed always give the same draw.
32. **Every valid draw is equally likely across seeds.** For up to 8 people this is checked two ways:
    each giver's possible recipients match the reference exactly, and the frequency of each whole draw
    over 20,000 seeds is within a total-variation distance of 0.06 of the uniform distribution. Above 8
    people, every valid draw must remain possible, and **the seed must change the draw at every size**:
    no group size may fall back to a fixed or seed-independent draw. Checked on 10-person rings (the
    four one-way draws and the two mutual draws must all appear within 400 seeds); on 13, 20 and 30
    people in couples, in both modes (200 seeds give at least 190 different draws, and each person
    gets at least 8 different recipients); and on 14 people one-way (over 400 seeds, between 40 and
    360 draws pair two people who drew each other).
33. Speed: for up to 100 people, when each person is in at most one exclusion (couples), `draw` returns
    in under 2 seconds.

## Gates

- CI runs a part's acceptance and mutation jobs only once none of that part's files still throws the
  stub's "not implemented" error. Until then the jobs are skipped (shown grey), not failed. From then
  on they run on every PR and must pass.
- Stryker must score 85% or more before a part counts as done: `npm run mutation:part1` for part one
  (it mutates only the part-one files and runs only their tests, since Stryker won't start while the
  draw's tests are red), `npm run mutation` for the whole core once part two lands.
- Any change to the contract or the suite needs Connor's approval recorded below, plus
  `npm run lock:update` in the same PR. CI labels such PRs "spec change".

## Approval record

Agent commits in this repo are authored as Connor, so a commit can't prove his approval. His approval is
recorded here in his own words, with the date, as he gave it in chat.

- **2026-11-29, Connor:** asked "Approve SPEC.md, the core rules for The Draw?", with the defaults he
  had not chosen explicitly listed (at least 3 people; whole-dollar budgets; one nudge per person per
  day; the receipt reminder 7 days before the party or at the draw if later; the keep check the day
  after the party, closing 5 days later, counts under 2 hidden; the organizer sees emails but never
  answers or the draw; givers never see skipped answers; every valid draw equally likely). He chose
  **"Approve as written"**. Approved at commit `f3c1607`. In the same change, the lock was extended to
  cover the Stryker and Vitest configs and the lock script itself; no rule changed.
- **2026-11-29, Connor (spec change):** part two's first implementation (PR #4) passed every check but
  ignored the seed above 12 people: it returned the first valid matching in join order, so a group of
  13 or more always got the same, guessable draw. That breaks rule 32, which the suite only checked up
  to 10 people. Asked how to handle it, Connor chose **"Add a test, send #4 back"**. Rule 32 now says
  the seed must change the draw at every size, and `part2.draw.test.ts` gained the tests named there.
- **2026-12-03, Connor (spec change):** the giver page's "Still stuck?" offered to reveal the
  recipient's one wish even when they had left it blank, so the tap revealed nothing, which felt like a
  gotcha. Rule 15 kept the giver view from knowing whether a wish exists before the tap. Asked how to
  fix it (change the spec, require the wish to finish the questionnaire, or soften the copy), Connor
  chose **"Change the spec"**: the giver view learns whether a wish exists, and the wish stays
  optional. Rule 14 now defines `hasOneWish`, rule 15's last sentence covers only wish changes that
  keep it blank or non-blank, `contract.ts` gained the field, and `part1.views.test.ts` and
  `fixtures.ts` test it. Asked who writes the core line, given CLAUDE.md rule 6 (a different model
  implements `src/core/`), he chose **"You, for this one part"**: a Claude session implemented
  `hasOneWish` in `views.ts`. This is a named-part exception to rule 6, limited to that one field; the
  rest of the core stays with the other model.
