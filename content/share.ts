/**
 * The organizer page's share card: the first thing an organizer sees after creating an exchange, and the
 * main action on that page until names are drawn. The Share button opens the phone's share sheet (Web
 * Share API) with `message` and the join link; where there is no share sheet, the join link's Copy box is
 * the fallback. Shell copy Connor approves word for word, like `pitch.ts`.
 *
 * Connor's edits, 2026-12-20: the message ends "so whoever draws you gets some clues instead of flying
 * blind, and you get a gift you'll actually appreciate." (he wrote "whoever draws gets"; "you" added to
 * match the sentence, to confirm), and the date reads "23rd", not "23".
 *
 * Status: APPROVED, version 2026-12-20.2. Connor, 2026-12-20, on every string below as written here
 * (including "whoever draws you gets"): "Yes all that sounds good. ... The copy is good too".
 */

export const SHARE_VERSION = "2026-12-20.2";

export const SHARE = {
  /** [APPROVED] The card's heading. */
  heading: "Now invite your group",
  /** [APPROVED] One line under the heading. */
  body: "Send the join link to your group chat. Nobody needs your email list: each person joins with their own.",
  /** [APPROVED] The primary button, which opens the share sheet. */
  button: "Share the join link",
  /** [APPROVED] The Copy box's label under the button (the same box is the whole card without a share sheet). */
  copyLabel: "Or copy the join link",
  /**
   * [APPROVED] The ready-made group-chat message. The share sheet adds the join link after it, so the
   * message never includes the link itself. `drawDate` is the short date, e.g. "Wednesday, December 23rd" (ordinal: Connor, 2026-12-20).
   */
  message: (exchangeName: string, drawDate: string) =>
    `I set up our Secret Santa, "${exchangeName}". Join with this link before names are drawn on ${drawDate}. It asks a few quick questions, so whoever draws you gets some clues instead of flying blind, and you get a gift you'll actually appreciate.`,
  /**
   * The same message without a date, for exchanges whose planned draw date has passed (joining stays
   * open until the organizer draws). Connor, 2026-12-20: "This all sounds good. Please proceed."
   */
  messageUndated: (exchangeName: string) =>
    `I set up our Secret Santa, "${exchangeName}". Join with this link before names are drawn. It asks a few quick questions, so whoever draws you gets some clues instead of flying blind, and you get a gift you'll actually appreciate.`,
} as const;
