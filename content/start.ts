/**
 * New words on the create form (/start). Like `pitch.ts`, this file is copy Connor approves word for word.
 *
 * Status: PROPOSED 2026-12-11, NOT YET APPROVED. Do not merge until Connor approves both strings word for
 * word. They label the fold that holds the optional settings (time zone, budget, house rule, gift
 * receipt), which start filled in, so a phone shows name, email, dates and Create without the rest.
 */
export const START_VERSION = "2026-12-11.1-proposed";

export const START = {
  // PROPOSED 2026-12-11, awaiting Connor's word-for-word approval:
  moreOptions: "Budget, house rule and time zone",
  // PROPOSED 2026-12-11, awaiting Connor's word-for-word approval:
  moreOptionsNote: "Already set to $25 to $50, sincere gifts only, and your time zone.",
} as const;
