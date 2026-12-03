/**
 * email-config.ts is tested on its own (tests/email-config.test.ts); this checks that sendEmail actually
 * uses it: the cap it hands to the send-slot reservation, and the sender it hands to Resend. The database
 * and Resend are stubbed; nothing is sent.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendLimits } from "../src/lib/email-config";

const reserveSendSlot = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/db/schema", () => import("../src/db/schema"));
vi.mock("@/db/client", () => {
  const chain = { values: async () => undefined, set: () => chain, where: async () => undefined };
  return { db: () => ({ insert: () => chain, update: () => chain }), sqlClient: () => ({}) };
});
vi.mock("../src/lib/send-slots", () => ({ reserveSendSlot }));

const EMAIL = {
  kind: "nudge",
  to: "sam@example.com",
  subject: "A nudge",
  html: "<p>Hi</p>",
  text: "Hi",
  exchangeId: "x1",
  participantId: "p1",
} as const;

beforeEach(() => reserveSendSlot.mockReset());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** email.ts reads its settings when it loads, so each case imports it afresh. */
async function loadEmail(env: Record<string, string>) {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  vi.resetModules();
  return import("../src/lib/email");
}

describe("sendEmail and the daily cap", () => {
  for (const [setting, cap] of [
    ["", 40],
    ["7", 7],
    ["90", 90],
    ["5000", 40],
  ] as const) {
    it(`reserves against a cap of ${cap} when DAILY_SEND_CAP is "${setting}"`, async () => {
      reserveSendSlot.mockResolvedValue(null);
      const { sendEmail, DAILY_SEND_CAP } = await loadEmail({ DAILY_SEND_CAP: setting });
      expect(await sendEmail(EMAIL)).toBe("capped");
      expect(DAILY_SEND_CAP).toBe(cap);
      expect(reserveSendSlot).toHaveBeenCalledTimes(1);
      expect(reserveSendSlot.mock.calls[0][2]).toEqual(sendLimits(cap));
    });
  }
});

describe("sendEmail and the reservation", () => {
  it("reserves for the email's own kind, exchange and person, which the reserve and the budget depend on", async () => {
    reserveSendSlot.mockResolvedValue(null);
    const { sendEmail } = await loadEmail({});
    await sendEmail(EMAIL);
    expect(reserveSendSlot.mock.calls[0][1]).toMatchObject({ kind: "nudge", exchangeId: "x1", participantId: "p1" });
  });
});

describe("sendEmail and the sender", () => {
  for (const [setting, from] of [
    ["", "The Draw <hello@draw.con.codes>"],
    ["The Draw <hello@example.com>", "The Draw <hello@example.com>"],
  ] as const) {
    it(`sends from ${from} when EMAIL_FROM is "${setting}"`, async () => {
      reserveSendSlot.mockResolvedValue(1);
      const fetch = vi.fn(async () => new Response(JSON.stringify({ id: "re_1" }), { status: 200 }));
      vi.stubGlobal("fetch", fetch);
      const { sendEmail } = await loadEmail({ EMAIL_FROM: setting, RESEND_API_KEY: "test-key" });
      expect(await sendEmail(EMAIL)).toBe("sent");
      const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
      expect(JSON.parse(String(init.body)).from).toBe(from);
    });
  }
});
