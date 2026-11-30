import { describe, expect, it } from "vitest";
import { refusalOutcome } from "../src/lib/email-status";

describe("refusalOutcome", () => {
  it("treats Resend's 429 (quota or rate limit) like the daily cap: stop, and don't blame the person", () => {
    expect(refusalOutcome(429)).toBe("capped");
  });
  it("treats any other refusal as failed", () => {
    expect(refusalOutcome(422)).toBe("failed");
    expect(refusalOutcome(500)).toBe("failed");
  });
});
