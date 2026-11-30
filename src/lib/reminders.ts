import { reminderAt } from "../core";

/**
 * True when the gift-receipt and budget reminder is due at the draw itself (the party is within 7 days
 * of it). Then the reveal email carries the receipt line and counts as the reminder, so nobody gets two
 * emails at once (design note, 2026-11-30).
 */
export function revealCarriesReminder(input: { drawnAt: number; partyAt: number }): boolean {
  return reminderAt(input) === input.drawnAt;
}
