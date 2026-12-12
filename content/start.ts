/**
 * New words on the create form (/start). Like `pitch.ts`, this file is copy Connor approves word for word.
 *
 * Status: APPROVED by Connor, 2026-12-12 (version 2026-12-12.1). He was shown both strings word for word
 * in Duet and answered: "Make these changes (or push back on anything) and then merge everything".
 * They label the fold that holds the optional settings (time zone, budget, house rule, gift receipt),
 * which start filled in, so a phone shows name, email, dates and Create without the rest.
 */
export const START_VERSION = "2026-12-12.1";

export const START = {
  moreOptions: "Budget, house rule and time zone",
  moreOptionsNote: "Already set to $25 to $50, sincere gifts only, and your time zone.",
} as const;
