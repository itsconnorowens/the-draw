/**
 * Where a new exchange's organizer came from, recorded on the exchange for the growth plan's readout
 * (2026-12-03): `allset`, `giver` and `email` are the "Start your own exchange" links participants see,
 * and `gads` is the Google Search test. Anything else is stored as null. No analytics script: this column
 * is the whole count.
 */
export const REFS = ["allset", "giver", "email", "gads"] as const;

export type Ref = (typeof REFS)[number];

export function parseRef(value: unknown): Ref | null {
  return typeof value === "string" && (REFS as readonly string[]).includes(value) ? (value as Ref) : null;
}

/** The start page (the create form), carrying where the visitor came from. */
export function startPath(ref: Ref | null): string {
  return ref ? `/start?ref=${ref}` : "/start";
}
