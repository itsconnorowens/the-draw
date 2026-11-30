import { describe, expect, it } from "vitest";
import { duplicateNames } from "../src/lib/people";
import { cleanName, normalizeEmail } from "../src/lib/validate";

describe("duplicateNames", () => {
  it("finds names that match after trimming and ignoring case, reported as first written", () => {
    expect(duplicateNames(["Sam", " sam ", "Ana"])).toEqual(["Sam"]);
    expect(duplicateNames(["Sam", "Ana", "SAM", "ana", "Bo"])).toEqual(["Sam", "Ana"]);
    expect(duplicateNames(["Sam", "Samantha"])).toEqual([]);
  });
});

describe("normalizeEmail", () => {
  it("lowercases and trims a plausible address", () => {
    expect(normalizeEmail(" A@B.co ")).toBe("a@b.co");
    expect(normalizeEmail("first.last+tag@example.com")).toBe("first.last+tag@example.com");
  });

  it("rejects things that aren't addresses", () => {
    expect(normalizeEmail("nope")).toBeNull();
    expect(normalizeEmail("a@b")).toBeNull();
    expect(normalizeEmail("a b@c.com")).toBeNull();
    expect(normalizeEmail(`${"a".repeat(250)}@b.com`)).toBeNull();
  });
});

describe("cleanName", () => {
  it("trims, collapses spaces, and refuses blank or overlong names", () => {
    expect(cleanName("  Ana   María ")).toBe("Ana María");
    expect(cleanName("   ")).toBeNull();
    expect(cleanName("x".repeat(61))).toBeNull();
  });
});
