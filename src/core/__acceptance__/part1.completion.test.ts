/** SPEC.md rules 11-12. FROZEN. */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Answers } from "../contract";
import { isComplete, recordCompletion } from "../index";
import { answersFor, arbAnswerShape, completeRef } from "./fixtures";

const blank: Answers = { taps: {}, prompts: [], pleaseNo: "", oneWish: "" };

describe("isComplete (SPEC rule 11)", () => {
  it("needs at least one non-blank prompt answer", () => {
    expect(isComplete(null)).toBe(false);
    expect(isComplete(blank)).toBe(false);
    expect(isComplete({ ...blank, prompts: [{ promptId: "q0", text: "  \n " }] })).toBe(false);
    expect(isComplete({ ...blank, taps: { t0: "a", t1: "b" }, pleaseNo: "no mugs" })).toBe(false);
    expect(
      isComplete({
        ...blank,
        prompts: [
          { promptId: "q0", text: " " },
          { promptId: "q1", text: "a farmers' market" },
        ],
      }),
    ).toBe(true);
  });

  it("matches the rule for generated answers", () => {
    fc.assert(
      fc.property(fc.option(arbAnswerShape, { nil: null }), (shape) => {
        const answers = shape ? answersFor("p0", "x", shape) : null;
        expect(isComplete(answers)).toBe(completeRef(answers));
      }),
    );
  });
});

describe("recordCompletion (SPEC rule 12)", () => {
  it("keeps the first completion time forever", () => {
    const done = { ...blank, prompts: [{ promptId: "q0", text: "yes" }] };
    expect(recordCompletion({ previous: 100, answers: done, now: 500 })).toBe(100);
    expect(recordCompletion({ previous: 100, answers: blank, now: 500 })).toBe(100);
    expect(recordCompletion({ previous: 100, answers: null, now: 500 })).toBe(100);
    expect(recordCompletion({ previous: null, answers: done, now: 500 })).toBe(500);
    expect(recordCompletion({ previous: null, answers: blank, now: 500 })).toBeNull();
    expect(recordCompletion({ previous: null, answers: null, now: 500 })).toBeNull();
  });

  it("matches the rule for generated answers", () => {
    fc.assert(
      fc.property(
        fc.option(fc.nat(), { nil: null }),
        fc.option(arbAnswerShape, { nil: null }),
        fc.nat(),
        (previous, shape, now) => {
          const answers = shape ? answersFor("p0", "x", shape) : null;
          const expected = previous ?? (completeRef(answers) ? now : null);
          expect(recordCompletion({ previous, answers, now })).toBe(expected);
        },
      ),
    );
  });
});
