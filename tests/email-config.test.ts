import { describe, expect, it } from "vitest";
import { DEFAULT_DAILY_SEND_CAP, DEFAULT_FROM, dailySendCap, emailFrom } from "../src/lib/email-config";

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
