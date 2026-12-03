/**
 * The giver page's words: the heading, the empty state, "I'm stuck", and "Reading the clues", three
 * worked examples of turning an answer into an idea (roadmap Wave 2 item 6). Like the deck in
 * `prompts.ts`, this file is shell copy Connor approves in chat; his words go in the record below.
 *
 * Status: APPROVED by Connor, 2026-11-30 (approval record below).
 *
 * The examples quote the deck's own example answers (the greyed-out placeholders in `prompts.ts`), so a
 * giver sees the same voice their recipient saw. Bump `CLUES_VERSION` on any wording change.
 *
 * Approval record (agent commits are authored as Connor, so a commit can't prove his approval; his
 * answer is recorded here as he gave it in chat):
 * - 2026-11-30, Connor: asked "Approve the giver-page wording ('Reading the clues' with 3 worked
 *   examples, the no-answers state, 'I'm stuck', and the reveal and reminder emails) as the wording for
 *   the December pilot?", after seeing it rendered at phone width. He chose "Approve as written". This
 *   file's wording, and the reveal and reminder emails in `src/emails/templates.ts`, are exactly what he
 *   saw (version 2026-11-30.1). In the same card he chose tap-to-reveal: the reveal counts as opened
 *   when the giver taps "Show me who I drew", not on the first page view, so email link scanners can't
 *   lock redraws.
 * - 2026-12-03, Connor: asked to approve the post-walk copy (the tip without its Please no sentence when
 *   there is none, and "I'm stuck" without "if they named one") after seeing it rendered at phone width,
 *   he chose "Approve as written" (version 2026-12-03.1).
 */

import { PROMPTS } from "./prompts";

export const CLUES_VERSION = "2026-12-03.1";

export interface WorkedExample {
  /** The move, as a short imperative. */
  readonly move: string;
  /** A prompt id from `prompts.ts`. */
  readonly promptId: string;
  readonly answer: string;
  /** How to read the answer. */
  readonly reading: string;
  /** What that reading turns into. */
  readonly ideas: string;
}

export const READING_THE_CLUES = {
  heading: "Reading the clues",
  intro:
    "Their answers aren't a wishlist. They're clues about what makes them happy. Three ways to turn a clue into a gift:",
  examples: [
    {
      move: "Follow the feeling, not the thing",
      promptId: "saturday-smell",
      answer: "Coffee, then cut grass, then something in the oven",
      reading: "Don't stop at coffee. This is someone who loves a slow morning at home.",
      ideas: "Beans from a local roaster with a simple pour-over, or a loaf tin and your best recipe on a card.",
    },
    {
      move: "Upgrade what they already use",
      promptId: "picky-about",
      answer: "Pens. Fine point, black ink, no exceptions.",
      reading: "They've told you the exact standard. Meet it; don't reinvent it.",
      ideas: "A box of the fine-point black pen they'd never splurge on, or a notebook worthy of it.",
    },
    {
      move: "Nudge them toward what they keep meaning to do",
      promptId: "meaning-to-start",
      answer: "Pottery. I took one class in 2019 and loved it.",
      reading: "The gift is a reason to start. Their quick taps tell you which kind.",
      ideas: "“Plans over things”: a drop-in class. “Things over plans”: an air-dry clay kit.",
    },
  ] satisfies readonly WorkedExample[],
  /** The closing tip, in parts: see `readingTip`. */
  tip: {
    pleaseNo: "Before you buy, check their Please no line.",
    pick: "Go with the clue you can most easily picture them enjoying.",
    pickAfterPleaseNo: "Then go with the clue you can most easily picture them enjoying.",
  },
} as const;

/**
 * The closing tip under the worked examples. Its Please no sentence shows only when the recipient wrote a
 * Please no line (Connor, prod walk 2026-12-02: telling a giver to check a line that isn't there reads as
 * a mistake).
 */
export function readingTip(hasPleaseNo: boolean): string {
  const { tip } = READING_THE_CLUES;
  return hasPleaseNo ? `${tip.pleaseNo} ${tip.pickAfterPleaseNo}` : tip.pick;
}

/** The organizer's draw screens. "How the draw works" is the roadmap's own three lines (Wave 2 item 3). */
export const DRAW_COPY = {
  howHeading: "How the draw works",
  how: [
    "Everyone gives once and gets once.",
    "The people you marked never draw each other.",
    "Nobody sees who drew whom, not even you.",
  ],
  modes: {
    "one-way": { label: "Everyone draws someone", helper: "Two people may happen to draw each other." },
    "mutual-pairs": {
      label: "Swap in pairs",
      helper: "People give to each other in pairs, with one group of three if the count is odd.",
    },
  },
  button: "Draw names",
  confirm: "Draw names now? Joining and answering close, and everyone gets an email saying their draw is ready.",
  confirmButton: "Yes, draw names",
  exclusionsHeading: "Who can't draw each other",
  exclusionsHelper: "Partners, housemates, anyone who'd rather not. A pair works both ways.",
  works: "The draw works with these rules.",
} as const;

/** The tap-to-reveal gate (Connor's choice, 2026-11-30): the tap is what counts as opened. */
export const REVEAL_COPY = {
  heading: "Your draw is ready",
  body: "Names have been drawn. Nobody else can see who you drew, not even the organizer.",
  button: "Show me who I drew",
  /** Above the name on the card that rises out of the envelope (the RevealMotion mock, 2026-12-01). */
  cardLabel: "You're giving to",
} as const;

export const GIVER_COPY = {
  heading: (name: string) => `You're giving to ${name}`,
  vibeLabel: "At a glance",
  answersLabel: "In their words",
  pleaseNoLabel: "Please no",
  rulesLabel: "The rules",
  receipt: "Please get one",
  noAnswers: (name: string) =>
    `${name} didn't get to the questions, so there are no clues this time. Go with what you know about them: the examples below work on anything they've said or done.`,
  stuck: {
    heading: "Still stuck?",
    helper:
      "Tap below and we'll show you one thing they'd love. Try the clues first: a surprise they didn't ask for usually goes further.",
    button: "I'm stuck",
    revealedLabel: (name: string) => `${name}'s one thing`,
    blank: (name: string) =>
      `${name} didn't name one thing. Go with the clue you can most easily picture them enjoying, and start there.`,
  },
} as const;

/** The prompt text for a worked example or an answer. */
export function promptText(promptId: string): string {
  return PROMPTS.find((p) => p.id === promptId)?.text ?? "";
}
