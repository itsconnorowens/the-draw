/** SPEC.md rules 4-10. FROZEN. */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  canDraw,
  canJoin,
  canNudge,
  canRedraw,
  keepCheckCloseAt,
  keepCheckSendAt,
  reminderAt,
  validateSchedule,
} from "../index";
import { DAY, makeExchange } from "./fixtures";

const NOW = Date.UTC(2026, 11, 1, 12, 0, 0);
const DRAWN = { p0: "p1", p1: "p2", p2: "p3", p3: "p0" };

describe("validateSchedule (SPEC rule 4)", () => {
  it("accepts a draw before a future party, including a draw planned for now", () => {
    expect(validateSchedule({ now: NOW, partyAt: NOW + 20 * DAY, drawAt: NOW + 10 * DAY })).toEqual([]);
    expect(validateSchedule({ now: NOW, partyAt: NOW + DAY, drawAt: NOW })).toEqual([]);
  });

  it("reports problems in order", () => {
    expect(validateSchedule({ now: NOW, partyAt: NOW, drawAt: NOW - DAY })).toEqual([
      "party-in-past",
      "draw-in-past",
    ]);
    expect(validateSchedule({ now: NOW, partyAt: NOW + DAY, drawAt: NOW + DAY })).toEqual([
      "draw-not-before-party",
    ]);
    expect(validateSchedule({ now: NOW, partyAt: NOW - DAY, drawAt: NOW - 2 * DAY })).toEqual([
      "party-in-past",
      "draw-in-past",
    ]);
    expect(validateSchedule({ now: NOW, partyAt: NOW - DAY, drawAt: NOW + DAY })).toEqual([
      "party-in-past",
      "draw-not-before-party",
    ]);
  });

  it("matches the rule for any times", () => {
    const t = fc.integer({ min: NOW - 30 * DAY, max: NOW + 30 * DAY });
    fc.assert(
      fc.property(t, t, (partyAt, drawAt) => {
        const expected: string[] = [];
        if (partyAt <= NOW) expected.push("party-in-past");
        if (drawAt < NOW) expected.push("draw-in-past");
        if (drawAt >= partyAt) expected.push("draw-not-before-party");
        expect(validateSchedule({ now: NOW, partyAt, drawAt })).toEqual(expected);
      }),
    );
  });
});

describe("canDraw (SPEC rule 5)", () => {
  it("allows a draw only before the party and only once", () => {
    expect(canDraw({ now: NOW, partyAt: NOW + DAY, drawn: false })).toBe(true);
    expect(canDraw({ now: NOW, partyAt: NOW, drawn: false })).toBe(false);
    expect(canDraw({ now: NOW, partyAt: NOW - 1, drawn: false })).toBe(false);
    expect(canDraw({ now: NOW, partyAt: NOW + DAY, drawn: true })).toBe(false);
  });
});

describe("canJoin (SPEC rule 6)", () => {
  it("is open before the draw and closed after it", () => {
    expect(canJoin(makeExchange())).toBe(true);
    expect(canJoin(makeExchange({ assignment: DRAWN }))).toBe(false);
  });
});

describe("canRedraw (SPEC rule 7)", () => {
  it("allows a redraw only after a draw that nobody has opened", () => {
    expect(canRedraw(makeExchange())).toBe(false);
    expect(canRedraw(makeExchange({ assignment: DRAWN }))).toBe(true);
    expect(
      canRedraw(makeExchange({ assignment: DRAWN, revealOpened: { p0: false, p1: false } })),
    ).toBe(true);
    expect(
      canRedraw(makeExchange({ assignment: DRAWN, revealOpened: { p0: false, p2: true } })),
    ).toBe(false);
  });
});

describe("canNudge (SPEC rule 8)", () => {
  it("allows one nudge a day", () => {
    expect(canNudge({ lastNudgedAt: null, now: NOW })).toBe(true);
    expect(canNudge({ lastNudgedAt: null, now: 0 })).toBe(true);
    expect(canNudge({ lastNudgedAt: NOW - DAY, now: NOW })).toBe(true);
    expect(canNudge({ lastNudgedAt: NOW - DAY + 1, now: NOW })).toBe(false);
    expect(canNudge({ lastNudgedAt: NOW, now: NOW })).toBe(false);
  });
});

describe("reminder and keep-check times (SPEC rules 9-10)", () => {
  it("sends the reminder 7 days before the party, or at the draw if that is later", () => {
    const partyAt = NOW + 20 * DAY;
    expect(reminderAt({ drawnAt: NOW, partyAt })).toBe(partyAt - 7 * DAY);
    expect(reminderAt({ drawnAt: partyAt - 3 * DAY, partyAt })).toBe(partyAt - 3 * DAY);
    fc.assert(
      fc.property(fc.integer({ min: -40 * DAY, max: 40 * DAY }), (offset) => {
        const drawnAt = partyAt + offset;
        expect(reminderAt({ drawnAt, partyAt })).toBe(Math.max(partyAt - 7 * DAY, drawnAt));
      }),
    );
  });

  it("sends the keep check a day after the party and closes it five days later", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 4_000_000_000_000 }), (partyAt) => {
        expect(keepCheckSendAt(partyAt)).toBe(partyAt + DAY);
        expect(keepCheckCloseAt(partyAt)).toBe(partyAt + 6 * DAY);
      }),
    );
  });
});
