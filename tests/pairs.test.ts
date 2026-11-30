import { describe, expect, it } from "vitest";
import { orderedPair } from "../src/lib/pairs";

describe("orderedPair", () => {
  it("puts the smaller id first", () => {
    expect(orderedPair("zed", "amy")).toEqual({ a: "amy", b: "zed" });
  });
  it("gives the same pair either way round", () => {
    expect(orderedPair("p1", "p2")).toEqual(orderedPair("p2", "p1"));
  });
});
