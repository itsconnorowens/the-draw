import { describe, expect, it } from "vitest";
import { vibePhrases } from "../src/lib/vibe";

describe("vibePhrases", () => {
  it("turns each answered tap into its deck phrase, in deck order", () => {
    expect(vibePhrases({ snack: "a", saturday: "a", "keep-or-do": "b" })).toEqual([
      "Plans over things",
      "Homebody",
      "Sweet tooth",
    ]);
  });

  it("puts the funny-gifts tap last", () => {
    expect(vibePhrases({ "funny-gifts": "b", shelves: "b" })).toEqual(["Always room for one more", "No joke gifts, please"]);
  });

  it("skips not-sure and unknown taps", () => {
    expect(vibePhrases({ snack: "not-sure", retired: "a" })).toEqual([]);
  });
});
