import { describe, expect, it } from "vitest";
import { defaultSchedule } from "../src/lib/time";

describe("the create form's starting dates", () => {
  it("draws in three days and parties on Christmas Eve when that leaves a week to shop", () => {
    expect(defaultSchedule("2026-12-11")).toEqual({ drawDate: "2026-12-14", partyDate: "2026-12-24" });
    expect(defaultSchedule("2026-11-20")).toEqual({ drawDate: "2026-11-23", partyDate: "2026-12-24" });
  });

  it("keeps Christmas Eve in late December while it's two or more days away, drawing by the 23rd", () => {
    expect(defaultSchedule("2026-12-16")).toEqual({ drawDate: "2026-12-19", partyDate: "2026-12-24" });
    expect(defaultSchedule("2026-12-20")).toEqual({ drawDate: "2026-12-23", partyDate: "2026-12-24" });
    expect(defaultSchedule("2026-12-22")).toEqual({ drawDate: "2026-12-23", partyDate: "2026-12-24" });
  });

  it("parties ten days after the draw when Christmas Eve is too close or past", () => {
    expect(defaultSchedule("2026-12-23")).toEqual({ drawDate: "2026-12-26", partyDate: "2027-01-05" });
    expect(defaultSchedule("2026-12-30")).toEqual({ drawDate: "2027-01-02", partyDate: "2027-01-12" });
    expect(defaultSchedule("2026-06-01")).toEqual({ drawDate: "2026-06-04", partyDate: "2026-06-14" });
  });

  it("always puts the draw before the party, across a year of start days", () => {
    for (let i = 0; i < 366; i++) {
      const today = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
      const { drawDate, partyDate } = defaultSchedule(today);
      expect(drawDate > today).toBe(true);
      expect(partyDate > drawDate).toBe(true);
    }
  });

  it("leaves the fields empty for anything that isn't a date (the server render)", () => {
    expect(defaultSchedule("")).toEqual({ drawDate: "", partyDate: "" });
  });
});
