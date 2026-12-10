/**
 * The questionnaire deck: the this-or-that taps, the prompt deck, the "Please no" line and the hidden
 * "one thing" field. This file is the shell's only oracle (CLAUDE.md, "The oracle split"): Connor
 * approves its wording in chat before the join link goes out, and his words are recorded below.
 *
 * Status: APPROVED by Connor, 2026-12-10 (version 2026-12-10.1; his answer is recorded in `pitch.ts`): two helper lines from
 * the copy review for the bare-name pitch (see `pitch.ts`). The wording before this was approved
 * 2026-11-29 (approval record at the end of this comment).
 *
 * Rules for editing it once people have answered:
 * - Never rename or reuse an `id`. Stored answers point at tap and prompt ids, so changing what an id
 *   means silently changes what everyone already said. Retire an id instead and add a new one.
 * - Bump `DECK_VERSION` on any wording change, so an answer can be read against the words its author saw.
 *
 * How the core sees these answers (src/core/contract.ts, `Answers`): a tap is stored as "a", "b" or
 * "not-sure"; a prompt answer as { promptId, text }. The giver never sees "not-sure" taps or blank
 * prompts (SPEC.md rule 13).
 *
 * Approval record (agent commits are authored as Connor, so a commit can't prove his approval; his
 * answer is recorded here as he gave it in chat):
 * - 2026-11-29, Connor: asked "Approve the draft questionnaire deck (5 taps plus the funny-gifts tap,
 *   12 prompts, the Please no line, the hidden one-thing field) as the wording for the December
 *   pilot?", after seeing it rendered at phone width. He chose "Approve as written". This file's
 *   wording is exactly what he saw (version 2026-11-29.1).
 * - 2026-12-03, Connor: asked to approve the post-walk copy (two to four prompts, "Pick two to four",
 *   the "{n} picked" counter, the answer-at-least-two message and the "all set" screen) after seeing it
 *   rendered at phone width, he chose "Approve as written" (version 2026-12-03.1). Asked whether the
 *   "all set" screen should be shorter, he chose "Keep it as built", "Back without saving" included.
 */

export const DECK_VERSION = "2026-12-10.1";

// ---------------------------------------------------------------- taps

export interface TapPair {
  readonly id: string;
  /** The half-sentence the participant reads. */
  readonly stem: string;
  /** Stored as "a". */
  readonly a: string;
  /** Stored as "b". */
  readonly b: string;
  /** How each choice reads in the giver's vibe line (Wave 2), e.g. "Homebody · Sweet tooth". */
  readonly vibe: { readonly a: string; readonly b: string };
}

/** The label for the third choice on every tap. Stored as "not-sure" and never shown to the giver. */
export const NOT_SURE = "Not sure";

export const TAPS: readonly TapPair[] = [
  {
    id: "keep-or-do",
    stem: "The best gifts are",
    a: "Something to keep",
    b: "Something to do",
    vibe: { a: "Things over plans", b: "Plans over things" },
  },
  {
    id: "everyday-or-treat",
    stem: "You'd rather get",
    a: "Something you'll use every day",
    b: "A treat you'd never buy yourself",
    vibe: { a: "Loves an everyday upgrade", b: "Loves a little luxury" },
  },
  {
    id: "shelves",
    stem: "Your shelves are",
    a: "Pretty bare, on purpose",
    b: "Always room for one more",
    vibe: { a: "Keeps things minimal", b: "Always room for one more" },
  },
  {
    id: "saturday",
    stem: "A free Saturday, you're",
    a: "Staying in",
    b: "Heading out",
    vibe: { a: "Homebody", b: "Out the door" },
  },
  {
    id: "snack",
    stem: "The snack drawer is",
    a: "Sweet",
    b: "Salty",
    vibe: { a: "Sweet tooth", b: "Salty over sweet" },
  },
];

/**
 * Shown only when the organizer's house rule is "Recipient's preference" (roadmap Wave 1 item 4). Stored
 * under `taps` like the others: "Love them" is "a", "Please don't" is "b", and "Maybe" is "not-sure",
 * so a maybe never reaches the giver and the gift stays sincere by default.
 */
export const FUNNY_GIFTS_TAP: TapPair & { readonly notSure: string } = {
  id: "funny-gifts",
  stem: "Funny gifts?",
  a: "Love them",
  b: "Please don't",
  notSure: "Maybe",
  vibe: { a: "Loves a funny gift", b: "No joke gifts, please" },
};

// ---------------------------------------------------------------- prompts

export interface Prompt {
  readonly id: string;
  readonly text: string;
  /** An example answer, shown greyed out in the empty field. Sets the tone: short and specific. */
  readonly placeholder: string;
}

/**
 * How many prompts each person answers: Save needs at least `PROMPTS_MIN` (a page rule, Connor's choice on
 * 2026-12-02), and at most `PROMPTS_MAX` can be picked. The core still counts one answer as answered
 * (SPEC.md rule 11), so someone who saved one before this rule is still answered.
 */
export const PROMPTS_MIN = 2;
export const PROMPTS_MAX = 4;

/** Longest prompt answer, in characters. */
export const PROMPT_MAX_LENGTH = 280;

export const PROMPTS: readonly Prompt[] = [
  {
    id: "saturday-smell",
    text: "The smell of a perfect Saturday",
    placeholder: "Coffee, then cut grass, then something in the oven",
  },
  {
    id: "taste-elsewhere",
    text: "A taste that takes you somewhere",
    placeholder: "Cardamom buns. I'm back in Stockholm.",
  },
  {
    id: "drawn-to",
    text: "A color, texture or material you're drawn to",
    placeholder: "Worn-in linen. Anything olive green.",
  },
  {
    id: "small-ritual",
    text: "A small ritual that makes your week",
    placeholder: "The Sunday crossword in bed with too much coffee",
  },
  {
    id: "could-be-nicer",
    text: "Something you use every day that could be nicer",
    placeholder: "My water bottle is held together with tape",
  },
  {
    id: "picky-about",
    text: "Something you're weirdly picky about",
    placeholder: "Pens. Fine point, black ink, no exceptions.",
  },
  {
    id: "rough-day",
    text: "What you reach for on a rough day",
    placeholder: "Salt and vinegar chips and a show I've seen ten times",
  },
  {
    id: "meaning-to-start",
    text: "Something you keep meaning to start (or start again)",
    placeholder: "Pottery. I took one class in 2019 and loved it.",
  },
  {
    id: "lost-track",
    text: "The last thing that made you lose track of time",
    placeholder: "Repotting every plant I own",
  },
  {
    id: "move-into",
    text: "A world you'd move into for a week: a book, a show, a game, a place",
    placeholder: "The Bake Off tent, with the ovens that never break",
  },
  {
    id: "day-out",
    text: "A day out you'd love, if someone else planned it",
    placeholder: "A long walk that ends at a good bakery",
  },
  {
    id: "still-love",
    text: "A gift you still use or love, years later",
    placeholder: "A cast-iron pan from my aunt. I use it every day.",
  },
];

// ---------------------------------------------------------------- the closing fields

export interface FreeField {
  readonly label: string;
  readonly helper: string;
  readonly placeholder: string;
  readonly maxLength: number;
}

/** Optional. The giver always sees it (SPEC.md rule 13). */
export const PLEASE_NO: FreeField = {
  label: "Please no",
  helper: "Anything your giver should steer clear of: allergies, a scent you can't stand, \"no more mugs\".",
  placeholder: "Nothing lavender. I have enough mugs.",
  maxLength: 200,
};

/**
 * Optional. Hidden from the giver until they tap "I'm stuck" (SPEC.md rule 14, Connor's choice
 * 2026-11-29), and the helper says so plainly.
 */
export const ONE_WISH: FreeField = {
  label: "If you had to name one thing",
  helper:
    "Optional, and hidden. Your giver sees this only if they get stuck and ask for help. Otherwise it stays hidden.",
  placeholder: "A really good bread knife",
  maxLength: 140,
};

// ---------------------------------------------------------------- the questionnaire's own words

export const QUESTIONNAIRE_COPY = {
  intro: "A few questions so whoever draws you has some good clues. About three minutes.",
  tapsHeading: "Quick taps",
  tapsHelper: "So your giver gets a feel for you. Tap whichever is closer.",
  promptsHeading: "Pick two to four",
  promptsHelper: "One line each is plenty. Small, specific details help your giver most.",
  /** Beside the heading, as prompts are picked. */
  promptsCount: (picked: number) => `${picked} picked`,
  /** When Save is pressed with fewer than `PROMPTS_MIN` answered. Nothing typed is lost. */
  promptsShort: "Answer at least two prompts before you save. Everything you typed is still here.",
  closingHeading: "Last thing",
} as const;

/** The "all set" screen: after a Save, and whenever someone who has answered opens their link before the draw. */
export const ALL_SET_COPY = {
  heading: "You're in",
  next: (drawDate: string) =>
    `Names are drawn on ${drawDate}. Then you'll get an email with a private link to see who you're giving to.`,
  /** Shown once, right after a Save. */
  saved: "Your answers are saved.",
  answersHeading: "Your answers",
  /** Under the one-thing answer, so nobody worries their giver can read it. */
  oneWishNote: "Hidden unless your giver gets stuck.",
  edit: "Edit my answers",
  /** Above the form opened by Edit: back to "all set", leaving the saved answers as they were. */
  back: "Back without saving",
} as const;
