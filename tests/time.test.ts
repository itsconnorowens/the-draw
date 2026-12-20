import { describe, expect, it } from "vitest";
import {
  agoLabel,
  formatInstant,
  ordinal,
  zonedToInstant,
} from "../src/lib/time";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("zonedToInstant", () => {
  it("converts a Pacific evening in December (UTC-8)", () => {
    expect(zonedToInstant("2026-12-21", "19:00", "America/Los_Angeles")).toBe(
      Date.UTC(2026, 11, 22, 3, 0),
    );
  });

  it("uses the offset in force on the day, across a DST change", () => {
    // New York springs forward on 2026-03-08 at 02:00; noon that day is UTC-4.
    expect(zonedToInstant("2026-03-08", "12:00", "America/New_York")).toBe(
      Date.UTC(2026, 2, 8, 16, 0),
    );
    expect(zonedToInstant("2026-03-07", "12:00", "America/New_York")).toBe(
      Date.UTC(2026, 2, 7, 17, 0),
    );
  });

  it("handles zones east of UTC and UTC itself", () => {
    expect(zonedToInstant("2026-12-21", "19:00", "Europe/London")).toBe(
      Date.UTC(2026, 11, 21, 19, 0),
    );
    expect(zonedToInstant("2026-12-21", "19:00", "Asia/Tokyo")).toBe(
      Date.UTC(2026, 11, 21, 10, 0),
    );
    expect(zonedToInstant("2026-12-21", "00:30", "UTC")).toBe(
      Date.UTC(2026, 11, 21, 0, 30),
    );
  });

  it("rejects malformed input and unknown zones", () => {
    expect(Number.isNaN(zonedToInstant("2026-13-01", "19:00", "UTC"))).toBe(
      true,
    );
    expect(Number.isNaN(zonedToInstant("2026-12-21", "7pm", "UTC"))).toBe(true);
    expect(
      Number.isNaN(zonedToInstant("2026-12-21", "19:00", "Mars/Olympus")),
    ).toBe(true);
  });
});

describe("formatInstant", () => {
  it("formats in the exchange's zone", () => {
    const at = Date.UTC(2026, 11, 22, 3, 0);
    expect(formatInstant(at, "America/Los_Angeles", "date")).toBe(
      "Monday, December 21",
    );
    expect(formatInstant(at, "America/Los_Angeles", "long")).toBe(
      "Monday, December 21 at 7:00 PM PST",
    );
    expect(formatInstant(at, "America/Los_Angeles", "short")).toBe(
      "Mon, Dec 21",
    );
    expect(formatInstant(at, "Europe/London", "short")).toBe("Tue, Dec 22");
  });
});

describe("agoLabel", () => {
  const now = Date.UTC(2026, 11, 5, 12, 0);
  it("reads naturally at each scale", () => {
    expect(agoLabel(now - 20_000, now)).toBe("just now");
    expect(agoLabel(now - MIN, now)).toBe("1 minute ago");
    expect(agoLabel(now - 5 * MIN, now)).toBe("5 minutes ago");
    expect(agoLabel(now - HOUR, now)).toBe("1 hour ago");
    expect(agoLabel(now - 3 * HOUR, now)).toBe("3 hours ago");
    expect(agoLabel(now - DAY, now)).toBe("yesterday");
    expect(agoLabel(now - 2 * DAY, now)).toBe("2 days ago");
  });

  it("never says a time is in the future", () => {
    expect(agoLabel(now + 5 * MIN, now)).toBe("just now");
  });
});

describe("ordinal dates", () => {
  it("adds st, nd, rd and th, with 11 to 13 as th", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "23rd",
      "31st",
    ]);
  });

  it("reads the day in the exchange's time zone", () => {
    const ms = Date.UTC(2026, 11, 24, 3); // Dec 24, 03:00 UTC is still Dec 23 in Los Angeles
    expect(formatInstant(ms, "America/Los_Angeles", "dateOrdinal")).toBe(
      "Wednesday, December 23rd",
    );
  });
});
