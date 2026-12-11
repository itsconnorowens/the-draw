/**
 * Where a new exchange's organizer came from, recorded on the exchange for the growth plan's readout
 * (2026-12-03): `allset`, `giver` and `email` are the "Start your own exchange" links participants see
 * (`email` in emails to people in an exchange, never the organizer's set-up email), and `gads` is the
 * Google Search test. The
 * freebie still to come brings three more, accepted now so the column needs no second pass: `freebie` in
 * its emails, `pdf` for the QR code on its PDF, `share` for its share message. Anything else is stored as
 * null. This column is the durable count; PostHog (src/lib/analytics.ts) also sees `ref` on funnel events.
 */
export const REFS = ["allset", "giver", "email", "gads", "freebie", "pdf", "share"] as const;

export type Ref = (typeof REFS)[number];

export function parseRef(value: unknown): Ref | null {
  return typeof value === "string" && (REFS as readonly string[]).includes(value) ? (value as Ref) : null;
}

/** The start page (the create form), carrying where the visitor came from. */
export function startPath(ref: Ref | null): string {
  return ref ? `/start?ref=${ref}` : "/start";
}
