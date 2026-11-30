# Wave 1, "Join and answer": design

> Approved by Connor on 2026-11-29 ("Go ahead" on the build plan below, in the session that drafted
> the deck). Items marked **(my call)** are execution choices made inside that plan; he can overrule
> any of them in review.

## Intent

Connor's December exchange needs people to join from a link and answer the questionnaire before the
draw (about Dec 11). Success is questionnaire completion, so everything here serves one thing: a
person goes from the group-chat link to answered clues in about three minutes, and the organizer can
see who is still waiting and chase them without being the nag. Roadmap: Wave 1 items 2 to 6.

**Non-goals:** the draw, exclusions, the reveal, the giver page (Wave 2); accounts; wishlists; AI;
analytics SDKs. **Anti-goals:** anything that shows the organizer an answer or a pairing; anything
that can burn the Resend quota Orchestrator's client email shares.

## Decisions (Connor, 2026-11-29)

- **Deck:** `content/prompts.ts`, approved as written (PR #5).
- **Abuse guard:** a daily send cap only, no create code. The create page is public on `*.vercel.app`.
- **Testing:** `RESEND_API_KEY` is now on Development too, so the walkthrough runs locally.
- **Plan:** Drizzle on Neon; pages render only the core's views; private links carry 32-byte random
  tokens stored as hashes; Resend's API called directly, every send logged, no retries; joining again
  with the same email re-sends the link; the organizer page shows names with emails; the warm paper
  look of the deck preview, nothing holiday-specific; two PRs.

## Approaches considered

| Approach | Trade-off | Verdict |
| --- | --- | --- |
| Server components + server actions, Drizzle on Neon's HTTP driver | One process, no API layer; actions re-check the link token themselves | **Chosen** |
| Route handlers + a client app | More code and a second place to authorize | Rejected |
| Prisma instead of Drizzle | Heavier client, binary engine; the roadmap names Drizzle | Rejected |

## Data

Tables (Drizzle, `src/db/schema.ts`; migrations in `drizzle/`):

- `exchanges`: name, organizer email, party and draw instants, time zone, budget min and max, receipt
  ask, house rule, the join code, the organizer's participant id.
- `participants`: exchange, name, email (lowercased; unique per exchange), answers (JSON, the core's
  `Answers` shape), first completion time, last nudge time, joined time, last link re-send time.
- `link_tokens`: sha256 of each private link's token, its kind (participant or organizer), and whom it
  opens. **(my call)** Every email that carries a private link mints a fresh token, and older tokens
  keep working, except that asking for your link again (joining again with your address) retires
  your older links once the new link's email has gone, so a link someone saw on screen by joining
  first with your address stops working, and a failed or capped email never locks you out (from the
  final review, 2026-11-29). Storing only hashes means a link can't be rebuilt
  later, and a nudge has to carry one.
- `nudges`: one row per nudge sent (the success-signal log).
- `email_log`: one row per send attempt: kind, status (sent, failed or capped), Resend id. The daily
  cap counts it.

Development and production share one Neon database, so test rows are deleted after testing.

## How the pages respect secrecy

`src/lib/exchange.ts` loads the rows and builds the core's `Exchange`. Pages get people only through
`organizerView` and `participantView`. The exchange's own settings that are not about people (join
code, time zone, house rule, receipt ask) travel as a small settings object. First completion goes
through `recordCompletion`, so it is never overwritten.

## Routes

- `/`: create an exchange. On success it emails the organizer (join link, organizer link, and their
  own questionnaire link when taking part) and redirects to the organizer page, so the link is on
  screen even if the email lands in spam.
- `/j/[code]`: join. What this is in one line, when the draw happens, the party date and budget. Name
  and email in; a new joiner lands on their private page (the link is on screen and emailed). An email
  that already joined only gets its link re-emailed, never shown, so nobody can open someone else's
  page by typing their address. Joining closes when the draw is recorded (`canJoin`).
- `/p/[token]`: the participant's page and questionnaire, editable while `canEdit`.
- `/o/[token]`: the organizer page. **(my call)** `/o/[token]/me` opens the organizer's own
  questionnaire when they take part, so they never hunt for a second email.

## Organizer page

Counted tabs (Joined · Answered · Waiting) as links, so they work without JavaScript. Each row: name,
email, "answered 2 days ago" or a Nudge button, or when the last nudge went. Above the list, before
the draw: "N people haven't answered yet. Their givers won't have any clues." A warning when two people
joined under the same name (compared trimmed and case-insensitive).

## Email

From `The Draw <hello@draw.con.codes>` through Resend's REST API with `fetch`, no SDK. Templates in
`src/emails/`: organizer links, join confirmation (also used for a re-send), nudge. Every email with a
private link says not to forward it.

Guards:

- **Daily cap (Connor's choice):** at most 40 sends in any rolling 24 hours across the app, counted in
  `email_log`. Past it the app sends nothing, logs `capped`, and says so on screen. **(my call on 40)**:
  the roadmap puts a 20-person exchange's peak day at about 40.
- **(my call)** No retries. A failed send is logged and reported on screen.
- **(my call)** At most 50 people per exchange; a link re-send at most once an hour per person.
- Nudges: `canNudge` (one per person per day). The action claims the slot with a conditional update
  before sending, so a double tap can't send twice, and gives the slot back if the send fails.

## Look

The deck preview's warm paper style: off-white paper, ink text, a serif for headings, one red accent,
phone first. Nothing holiday-specific.

## Left to the builder

Copy on the create, join and organizer pages, which Connor reviews in screenshots; the time zone
list; the exact layout.
