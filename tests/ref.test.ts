import { describe, expect, it } from "vitest";
import { isPublicLaunch } from "../src/lib/launch";
import { parseRef, startPath } from "../src/lib/ref";

describe("parseRef", () => {
  it("keeps the four known sources", () => {
    for (const ref of ["allset", "giver", "email", "gads"]) expect(parseRef(ref)).toBe(ref);
  });

  it("drops anything else to null", () => {
    for (const value of [undefined, null, "", "GADS", "gads ", "twitter", ["gads"], 1]) expect(parseRef(value)).toBeNull();
  });
});

describe("startPath", () => {
  it("carries a known source to the start page", () => {
    expect(startPath("giver")).toBe("/start?ref=giver");
    expect(startPath(null)).toBe("/start");
  });
});

describe("isPublicLaunch", () => {
  it("is on only for the exact value on", () => {
    expect(isPublicLaunch({ PUBLIC_LAUNCH: "on" })).toBe(true);
    for (const value of [undefined, "", "true", "1", "ON", "off"]) expect(isPublicLaunch({ PUBLIC_LAUNCH: value })).toBe(false);
  });
});
