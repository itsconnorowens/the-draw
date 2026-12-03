import { describe, expect, it } from "vitest";
import { isPublicLaunch, isSearchIndexing } from "../src/lib/launch";
import { parseRef, startPath } from "../src/lib/ref";

describe("parseRef", () => {
  it("keeps the known sources, including the freebie ones still to come", () => {
    for (const ref of ["allset", "giver", "email", "gads", "freebie", "pdf", "share"]) expect(parseRef(ref)).toBe(ref);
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

describe("isSearchIndexing", () => {
  it("is on only when both switches are exactly on", () => {
    expect(isSearchIndexing({ PUBLIC_LAUNCH: "on", SEARCH_INDEXING: "on" })).toBe(true);
    expect(isSearchIndexing({ PUBLIC_LAUNCH: "on" })).toBe(false);
    expect(isSearchIndexing({ SEARCH_INDEXING: "on" })).toBe(false);
    for (const value of [undefined, "", "true", "ON", "off"])
      expect(isSearchIndexing({ PUBLIC_LAUNCH: "on", SEARCH_INDEXING: value })).toBe(false);
  });
});
