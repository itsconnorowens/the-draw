import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DEFAULT_DAILY_SEND_CAP, DEFAULT_FROM, MAX_DAILY_SEND_CAP, dailySendCap, emailFrom, sendLimits } from "../src/lib/email-config";

describe("sendLimits", () => {
  it("holds 15 of today's 40 for reveal emails, and lets one exchange send 20 of the rest", () => {
    expect(sendLimits(40)).toEqual({ cap: 40, revealReserve: 15, exchangeBudget: 20 });
  });

  it("scales with the cap after the email move (90)", () => {
    expect(sendLimits(90)).toEqual({ cap: 90, revealReserve: 34, exchangeBudget: 45 });
  });

  it("rounds the reserve up and the budget down, even at small or uneven caps", () => {
    expect(sendLimits(1)).toEqual({ cap: 1, revealReserve: 0, exchangeBudget: 1 });
    expect(sendLimits(9)).toEqual({ cap: 9, revealReserve: 4, exchangeBudget: 4 });
    expect(sendLimits(100)).toEqual({ cap: 100, revealReserve: 38, exchangeBudget: 50 });
  });

  it("always leaves room for both reveals and everything else, at any cap", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: MAX_DAILY_SEND_CAP }), (cap) => {
        const { revealReserve, exchangeBudget } = sendLimits(cap);
        expect(revealReserve).toBeGreaterThanOrEqual(0);
        expect(cap - revealReserve).toBeGreaterThanOrEqual(1);
        expect(exchangeBudget).toBeGreaterThanOrEqual(1);
        expect(exchangeBudget).toBeLessThanOrEqual(cap);
      }),
    );
  });
});

describe("emailFrom", () => {
  it("is the pilot sender until EMAIL_FROM is set", () => {
    expect(emailFrom({})).toBe(DEFAULT_FROM);
    expect(emailFrom({ EMAIL_FROM: "   " })).toBe(DEFAULT_FROM);
    expect(DEFAULT_FROM).toBe("The Draw <hello@draw.con.codes>");
  });

  it("uses EMAIL_FROM, trimmed", () => {
    expect(emailFrom({ EMAIL_FROM: " The Draw <hello@example.com> " })).toBe("The Draw <hello@example.com>");
  });
});

describe("dailySendCap", () => {
  it("is 40 until DAILY_SEND_CAP is set", () => {
    expect(dailySendCap({})).toBe(40);
    expect(DEFAULT_DAILY_SEND_CAP).toBe(40);
  });

  it("uses a whole number from 1 to 1000", () => {
    expect(dailySendCap({ DAILY_SEND_CAP: "90" })).toBe(90);
    expect(dailySendCap({ DAILY_SEND_CAP: " 1 " })).toBe(1);
    expect(dailySendCap({ DAILY_SEND_CAP: "1000" })).toBe(1000);
  });

  it("falls back to 40 for anything else, so a typo only ever sends less", () => {
    for (const value of ["", "0", "-5", "1001", "90.5", "9e9", "ninety", "90 a day"]) {
      expect(dailySendCap({ DAILY_SEND_CAP: value })).toBe(40);
    }
  });
});
