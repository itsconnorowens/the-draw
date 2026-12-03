/**
 * Why The Draw beats a wishlist, how it works, and the join pages' own words (prod walk, 2026-12-02:
 * Connor asked for "why this is valuable" copy on four surfaces, and a join landing page before the form).
 * Like `prompts.ts` and `clues.ts`, this file is shell copy Connor approves in chat.
 *
 * Status: APPROVED by Connor, 2026-12-03 (approval record below).
 *
 * Approval record (agent commits are authored as Connor, so a commit can't prove his approval; his
 * answer is recorded here as he gave it in chat):
 * - 2026-12-03, Connor: asked to approve the post-walk copy (this file's pitch, steps and join copy,
 *   plus the questionnaire and giver-page changes) after seeing it rendered at phone width in the
 *   post-walk screenshots, he chose "Approve as written" (version 2026-12-03.1). Asked whether the pitch
 *   should also go in the organizer's "Your exchange is set up" email, he chose "Add it to the organizer
 *   email": it carries `home`, the organizer-facing version, under the join link.
 *
 * The point to make, in his words: clues are helpful, and they make a meaningful gift easier to find.
 */

export const PITCH_VERSION = "2026-12-03.1";

export const WHY_CLUES = {
  heading: "Why clues beat a wishlist",
  /** The join landing page: the main pitch, to someone deciding whether to join. */
  landing: [
    "A wishlist tells your giver what to buy. Clues tell them who you are.",
    "That's more help than a guess, and it makes a meaningful gift easier to find: something you'd never think to put on a list.",
  ],
  /** The home page, to an organizer deciding whether to start an exchange. */
  home: "A wishlist tells people what to buy. Clues tell them who they're buying for. That's more help than a guess, and it makes a meaningful gift easier to find.",
  /** One sentence: the top of the questionnaire, and the welcome email. */
  short: "Clues beat a wishlist: they tell your giver who you are, not just what to buy, so a meaningful gift is easier to find.",
} as const;

/** The join landing page's three steps. */
export const HOW_IT_WORKS = {
  heading: "How it works",
  steps: (drawDate: string) => [
    "Join, then answer a few quick questions. It takes about three minutes.",
    `Names are drawn on ${drawDate}. Nobody sees who drew whom, not even the organizer.`,
    "You get an email with a private link: who you're giving to, and their clues.",
  ],
};

/** The join landing page's button, and the form page behind it. */
export const JOIN_COPY = {
  button: "Join",
  back: "Back",
  formHeading: "Join the exchange",
  formIntro: "Your name and email, then a few quick questions. About three minutes in all.",
} as const;
