/**
 * The organizer reminder: one email to an organizer whose group hasn't joined yet, N hours after they
 * created the exchange (src/lib/organizer-nudge.ts). It carries the join link and the same group-chat
 * message as the organizer page's Share button (`content/share.ts`, `SHARE.message`). Shell copy Connor
 * approves word for word, like `pitch.ts`.
 *
 * Status: PROPOSED, version 2026-12-20.2. Not approved yet: every string below, and N (6 hours, in
 * src/lib/organizer-nudge.ts), need Connor's approval, recorded here, before this ships.
 */

export const ORGANIZER_NUDGE_VERSION = "2026-12-20.2";

/** Who has joined so far, which picks the opening line. */
export type JoinedSoFar = "nobody" | "just-you" | "one";

export const ORGANIZER_NUDGE = {
  /** [PROPOSED] The subject line. */
  subject: (exchangeName: string) =>
    `Send your group the link: ${exchangeName}`,
  /** [PROPOSED] The opening line, by who has joined so far. */
  opening: (exchangeName: string, joined: JoinedSoFar) =>
    joined === "just-you"
      ? `So far it's just you in “${exchangeName}”. Your group joins with the link below.`
      : joined === "one"
        ? `One person has joined “${exchangeName}” so far. Everyone else joins with the link below.`
        : `Nobody has joined “${exchangeName}” yet. Your group joins with the link below.`,
  /** [PROPOSED] Before the ready-made message. */
  pasteIntro: "The quickest way is to paste this into your group chat:",
  /** [PROPOSED] The join link button's label. */
  joinButton: "The join link",
  /** [PROPOSED] After the join link. `drawLabel` is e.g. "Wednesday, December 23 at 7:00 PM PST". */
  deadline: (drawLabel: string) =>
    `Anyone with the link can join until names are drawn on ${drawLabel}.`,
  /**
   * [PROPOSED] Only when the organizer is taking part and hasn't answered yet (2 of 20 such organizers had,
   * Dec 11–18). Goes after the deadline line, above its own button to their answers page.
   */
  ownAnswersIntro:
    "One more thing: you haven't answered your own questions yet. They take a few minutes, and they're the clues whoever draws you will go on.",
  /** [PROPOSED] That button's label, the same words as the link on the organizer page. */
  ownAnswersButton: "Answer your own questions",
  /** [PROPOSED] Above the organizer page button. */
  organizerIntro:
    "Your organizer page shows who has joined and who is still answering.",
  /** [PROPOSED] The organizer page button's label. */
  organizerButton: "Your organizer page",
  /** [PROPOSED] The fine print. */
  dontForward: "The organizer link is just for you. Please don't forward it.",
  /** [PROPOSED] The last line. */
  onlyOnce: "This is the only reminder we'll send about it.",
} as const;
