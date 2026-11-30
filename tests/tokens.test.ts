import { describe, expect, it } from "vitest";
import { hashToken, newId, newJoinCode, newToken } from "../src/lib/tokens";

describe("link tokens", () => {
  it("are 32 random bytes in base64url, and differ every time", () => {
    const a = newToken();
    const b = newToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it("hash to a stable sha256 hex digest", () => {
    expect(hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(hashToken(newToken())).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("ids and join codes", () => {
  it("are url-safe and distinct", () => {
    expect(newId()).toMatch(/^[A-Za-z0-9_-]{16}$/);
    expect(newJoinCode()).toMatch(/^[a-z0-9]{10}$/);
    expect(newJoinCode()).not.toBe(newJoinCode());
  });
});
