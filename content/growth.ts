/**
 * "Start your own exchange": three quiet invitations for a participant to run an exchange of their own
 * (the StartYourOwn mock, 2026-12-03). One card at the end of the "all set" screen, one section at the end
 * of the giver page, and one line at the foot of every email. Each link says where it came from
 * (`src/lib/ref.ts`), and all three show only while the launch switch is on (`src/lib/launch.ts`), which
 * stays off until The Draw has its own domain and email sender. Like `pitch.ts`, this file is shell copy
 * Connor approves in chat.
 *
 * Status: APPROVED by Connor, 2026-12-10 (version 2026-12-10.1; his answer is recorded in `pitch.ts`): the copy review for
 * the bare-name pitch (see `pitch.ts`). The wording before this was approved 2026-12-03 (approval
 * record below).
 *
 * Approval record (agent commits are authored as Connor, so a commit can't prove his approval; his
 * answers are recorded here as he gave them, through the question tool in the session that relayed them):
 * - 2026-12-03, Connor: asked to approve this file word for word (version 2026-12-03.1), he chose
 *   "Approve as written".
 * - 2026-12-03, Connor: asked whether organizers see these too (a line in the organizer's email, the card
 *   on their own answers page), he chose "Participants only, as built".
 *
 * Left out on purpose: the mock's "after the party" wording for the all-set card. The all-set screen only
 * exists before the draw, so that wording would never show.
 */

export const GROWTH_VERSION = "2026-12-10.1";

export const START_YOUR_OWN = {
  /** The card at the end of the "all set" screen, after a participant has answered. */
  allSet: {
    heading: "Running another exchange?",
    body: "Start one here for the office or your friends. It's free, and nobody needs an account.",
  },
  /** The last section of the giver page, after "Still stuck?". */
  giver: {
    heading: "Liked having clues to go on?",
    body: "Start an exchange for another group. It's free, and nobody needs an account.",
  },
  /** The button in both places. */
  button: "Start your own exchange",
  /** The line at the foot of every email: the words, then the link, then a full stop. */
  email: {
    line: "Running another exchange this year?",
    link: "Start one with The Draw",
  },
} as const;
