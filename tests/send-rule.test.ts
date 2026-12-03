import { describe, expect, it } from "vitest";
import type { EmailKind } from "../src/db/schema";
import { sendLimits } from "../src/lib/email-config";
import { slotRule } from "../src/lib/send-slots";

const LIMITS = sendLimits(40); // cap 40, reveal reserve 15, exchange budget 20

describe("slotRule: how much of the daily cap each kind of email may use", () => {
  it("lets a reveal use the whole cap, reserved slots included, with no per-exchange limit", () => {
    expect(slotRule("reveal", LIMITS)).toEqual({ total: 40, perExchange: null });
  });

  it("keeps a reminder out of the reveal reserve, but not under the exchange's budget", () => {
    expect(slotRule("reminder", LIMITS)).toEqual({ total: 25, perExchange: null });
  });

  for (const kind of ["organizer-links", "join", "link-again", "nudge"] as const satisfies readonly EmailKind[]) {
    it(`keeps ${kind} out of the reveal reserve and under the exchange's daily budget`, () => {
      expect(slotRule(kind, LIMITS)).toEqual({ total: 25, perExchange: 20 });
    });
  }
});
