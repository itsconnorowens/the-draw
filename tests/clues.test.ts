import { describe, expect, it } from "vitest";
import { READING_THE_CLUES, readingTip } from "../content/clues";

describe("the giver page's tip picks its parts", () => {
  it("starts with the Please no sentence when the recipient wrote a Please no line", () => {
    expect(readingTip(true)).toBe(
      "Before you buy, check their Please no line. Then go with the clue you can most easily picture them enjoying.",
    );
  });

  it("drops the Please no sentence when there is none, and keeps the rest", () => {
    const tip = readingTip(false);
    expect(tip).toBe("Go with the clue you can most easily picture them enjoying.");
    expect(tip).not.toContain("Please no");
    expect(tip).not.toContain(READING_THE_CLUES.tip.pleaseNo);
  });
});
