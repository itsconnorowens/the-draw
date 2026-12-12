/**
 * The home page's words: the landing page for someone who has never heard of The Draw, most often a
 * participant who wants to run their own exchange (the growth plan, 2026-12-03, and the LandingPhone and
 * LandingDesktop mocks on the Direction C canvas, row 4). Like `pitch.ts`, this file is shell copy Connor
 * approves word for word in chat.
 *
 * Status: APPROVED by Connor, 2026-12-12 (version 2026-12-12.2): the home page drops `ctaNote` from
 * under the button (the share card keeps it), and the FAQ heading is "FAQs". Before that, 2026-12-12
 * (version 2026-12-12.1) added one line, `ctaHow`. Everything else is unchanged from:
 *
 * Previous status: APPROVED by Connor, 2026-12-10 (version 2026-12-10.1; his answer is recorded in `pitch.ts`): the copy review for
 * the bare-name pitch (see `pitch.ts`). The wording before this was approved 2026-12-03 (approval
 * record below).
 *
 * Approval record (agent commits are authored as Connor, so a commit can't prove his approval; his
 * answer is recorded here as he gave it, through the question tool in the session that relayed it):
 * - 2026-12-02, Connor chose the headline: "Secret Santa, with gifts worth keeping."
 * - 2026-12-11, Connor chose "Short, 116 chars (Recommended)" for `meta.description`: the sentence
 *   now ends at "than a name.", because share previews and Google cut the 162-character version off.
 * - 2026-12-12, Connor chose the `ctaHow` line in Duet, from two options, by answering "Who they're
 *   buying for": "Share one link in the group chat, and everyone learns who they're buying for by email."
 * - 2026-12-03, Connor: asked to approve this file word for word (version 2026-12-04.1), including the
 *   lines flagged for a second look ("Sincere gifts, funny ones, or let each person say: you set the
 *   house rule.", the FAQ's "tips that work on anything they know about them" and white elephant's "Not
 *   yet."), he chose "Approve as written".
 * - 2026-12-12, Connor, on a screenshot of the hero: "The FAQ already captures free and no-account,
 *   so let's just cut it down to the final sentence" and "rename 'Questions' at the bottom to 'FAQs'".
 *
 * The page also reuses approved copy word for word: `WHY_CLUES.home` under the headline, `WHY_CLUES.landing` in the "Why the questions?" box,
 * the giver page's worked examples (`clues.ts`), and the deck's own taps, prompts and vibe phrases.
 *
 * Nothing here claims what isn't true today: no user counts, no testimonials, no "no ads" promise, and
 * white elephant is a plain "not yet".
 */

import type { TapChoice } from "../src/core/contract";

export const LANDING_VERSION = "2026-12-12.2";

export const LANDING = {
  meta: {
    title: "The Draw: Secret Santa, with gifts worth keeping",
    description:
      "A free Secret Santa where everyone answers a few quick questions, so whoever draws them has more to go on than a name.",
  },
  kicker: "A gift exchange",
  headline: "Secret Santa, with gifts worth keeping.",
  cta: "Start a gift exchange",
  /** The share card's line. The home page leaves it to the FAQ. */
  ctaNote: "Free. Nobody needs an account.",
  /** Under the button on the home page. */
  ctaHow: "Share one link in the group chat, and everyone learns who they're buying for by email.",

  /** The sample giver page in the hero: example answers, shown through the live deck and giver words. */
  sample: {
    label: "What your giver sees",
    name: "Sam",
    taps: { "everyday-or-treat": "b", saturday: "a", snack: "b" } satisfies Record<string, TapChoice>,
    answers: [
      { promptId: "small-ritual", text: "Friday pizza night. Dough from scratch, always." },
      { promptId: "move-into", text: "Any kitchen in a Studio Ghibli film" },
    ],
    pleaseNo: "Nothing scented. No more tote bags.",
  },

  how: {
    heading: "How it works",
    steps: [
      {
        title: "1. Start it, share one link",
        body: "Pick the draw date, the party and a budget. Everyone joins from one link in the group chat.",
      },
      {
        title: "2. Everyone answers a few quick questions",
        body: "A few this-or-that taps and two to four short prompts. About three minutes each.",
      },
      {
        title: "3. Names are drawn, and the clues arrive",
        body: "Each giver gets an email with a private link: who they're giving to, and their clues. Nobody sees who drew whom, not even you.",
      },
    ],
    /** The little join-link picture in step 1. */
    shareSample: "Join the Family Swap",
    copyLabel: "Copy link",
  },

  clues: {
    heading: "Clues, and how to read them",
    intro:
      "Everyone answers a few short prompts. Their giver sees the answers, with examples of how to turn one into a gift.",
  },

  organizer: {
    heading: "The organizer's side",
    rows: [
      {
        title: "Couples never draw each other",
        body: "Mark partners, housemates, anyone who would rather not. A pair works both ways.",
      },
      {
        title: "One budget, and a gift-receipt nudge",
        body: "Everyone sees the range. Givers are asked to tuck in a receipt.",
      },
      { title: "See who's in", body: "Watch people join, and nudge anyone who hasn't answered yet." },
      {
        title: "Reminders before the party",
        body: "Givers get an email about a week before the party with the date, the budget and the gift-receipt ask.",
      },
    ],
  },

  crowd: {
    heading: "For any crowd",
    groups: ["Family", "Friends", "The office"],
    body: "Sincere gifts, funny ones, or let each person say: you set the house rule.",
  },

  faq: {
    heading: "FAQs",
    items: [
      { q: "Is it free?", a: "Yes, and nobody needs an account. Links arrive by email." },
      { q: "Can I see who drew whom?", a: "No. Nobody can, not even you as the organizer." },
      { q: "Do I have to take part?", a: "No. You can run the exchange without being in the draw." },
      {
        q: "What if someone doesn't answer?",
        a: "Nudge them from your page. If they still don't, their giver gets tips for working from what they already know.",
      },
      {
        q: "Can I use it for a white elephant?",
        a: "Not yet. Today it runs a classic draw: everyone gives once and gets once.",
      },
      { q: "What does everyone need?", a: "An email address. No app and no password." },
    ],
  },

  closing: { heading: "Got an exchange coming up?" },
} as const;
