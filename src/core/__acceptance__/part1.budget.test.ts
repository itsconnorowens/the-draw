/** SPEC.md rules 1-3. FROZEN. */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { validateBudget } from "../index";

describe("validateBudget (SPEC rules 1-3)", () => {
  it("accepts a whole-dollar range, an equal min and max, and zero", () => {
    expect(validateBudget({ min: 20, max: 40 })).toEqual([]);
    expect(validateBudget({ min: 25, max: 25 })).toEqual([]);
    expect(validateBudget({ min: 0, max: 0 })).toEqual([]);
  });

  it("reports a minimum above the maximum", () => {
    expect(validateBudget({ min: 50, max: 20 })).toEqual(["min-above-max"]);
  });

  it("reports a negative amount, at either end", () => {
    expect(validateBudget({ min: -5, max: 20 })).toEqual(["negative"]);
    expect(validateBudget({ min: 0, max: -1 })).toEqual(["negative", "min-above-max"]);
  });

  it("reports cents", () => {
    expect(validateBudget({ min: 19.99, max: 40 })).toEqual(["not-whole-dollars"]);
  });

  it("reports a non-number on its own", () => {
    expect(validateBudget({ min: Number.NaN, max: 20 })).toEqual(["not-a-number"]);
    expect(validateBudget({ min: 20, max: Number.POSITIVE_INFINITY })).toEqual(["not-a-number"]);
    expect(validateBudget({ min: Number.NaN, max: -1.5 })).toEqual(["not-a-number"]);
  });

  it("reports several problems in order, each once", () => {
    expect(validateBudget({ min: -1.5, max: -3 })).toEqual([
      "not-whole-dollars",
      "negative",
      "min-above-max",
    ]);
  });

  it("for whole non-negative dollars, is valid exactly when min <= max", () => {
    fc.assert(
      fc.property(fc.nat({ max: 10_000 }), fc.nat({ max: 10_000 }), (min, max) => {
        expect(validateBudget({ min, max })).toEqual(min <= max ? [] : ["min-above-max"]);
      }),
    );
  });
});
