import { describe, expect, it } from "vitest";
import { revealCarriesReminder } from "../src/lib/reminders";

const DAY = 86_400_000;
const drawnAt = Date.UTC(2026, 11, 12);

describe("revealCarriesReminder", () => {
  it("is true when the party is within 7 days of the draw (the reminder is due at the draw)", () => {
    expect(revealCarriesReminder({ drawnAt, partyAt: drawnAt + 3 * DAY })).toBe(true);
    expect(revealCarriesReminder({ drawnAt, partyAt: drawnAt + 7 * DAY })).toBe(true);
  });
  it("is false when the reminder is due later", () => {
    expect(revealCarriesReminder({ drawnAt, partyAt: drawnAt + 7 * DAY + 1 })).toBe(false);
    expect(revealCarriesReminder({ drawnAt, partyAt: drawnAt + 10 * DAY })).toBe(false);
  });
});
