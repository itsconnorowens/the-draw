/**
 * Runs against the real database, so it is skipped unless DATABASE_URL is set (CI has none). Locally:
 *   DATABASE_URL="$(grep ^DATABASE_URL= .env.local | cut -d= -f2- | tr -d '"')" npx vitest run tests/send-slots.db.test.ts
 * It reserves a few slots and deletes its own rows afterwards.
 */
import { neon } from "@neondatabase/serverless";
import { afterAll, describe, expect, it } from "vitest";
import type { EmailKind } from "../src/db/schema";
import type { SendLimits } from "../src/lib/email-config";
import { reserveSendSlot } from "../src/lib/send-slots";

const url = process.env.DATABASE_URL;
const MARKER = `test-send-slots-${Date.now()}`;
const OTHER = `${MARKER}-other`;

/** Only the cap: no reserve, and a budget too large to matter. */
const capOnly = (cap: number): SendLimits => ({ cap, revealReserve: 0, exchangeBudget: 100_000 });

describe.skipIf(!url)("reserveSendSlot (database)", () => {
  const sql = neon(url ?? "postgres://unused");
  const reserve = (kind: EmailKind, limits: SendLimits, exchangeId = MARKER) =>
    reserveSendSlot(sql, { kind, exchangeId, participantId: null }, limits);
  const used = async () => {
    const [{ n }] = (await sql`select count(*)::int as n from email_log
      where status in ('sent', 'pending', 'uncertain') and created_at >= now() - interval '24 hours'`) as { n: number }[];
    return n;
  };

  afterAll(async () => {
    await sql`delete from email_log where exchange_id in (${MARKER}, ${OTHER})`;
  });

  it("keeps the reserved slots for reveal emails", async () => {
    const limits = { cap: (await used()) + 3, revealReserve: 2, exchangeBudget: 100_000 };
    expect(await reserve("nudge", limits)).not.toBeNull();
    expect(await reserve("nudge", limits)).toBeNull(); // only the reserve is left
    expect(await reserve("reminder", limits)).toBeNull();
    expect(await reserve("reveal", limits)).not.toBeNull();
    expect(await reserve("reveal", limits)).not.toBeNull();
    expect(await reserve("reveal", limits)).toBeNull(); // the whole cap is used
  });

  it("stops one exchange at its daily budget without stopping another, or its reveals and reminders", async () => {
    const limits = { cap: (await used()) + 100, revealReserve: 0, exchangeBudget: 2 };
    expect(await reserve("join", limits)).not.toBeNull();
    expect(await reserve("link-again", limits)).not.toBeNull();
    expect(await reserve("join", limits)).toBeNull();
    expect(await reserve("join", limits, OTHER)).not.toBeNull();
    expect(await reserve("reminder", limits)).not.toBeNull();
    expect(await reserve("reveal", limits)).not.toBeNull();
  });

  it("never grants more slots than the cap, even when requests arrive together", async () => {
    const [{ used }] = (await sql`select count(*)::int as used from email_log
      where status in ('sent', 'pending') and created_at >= now() - interval '24 hours'`) as { used: number }[];
    const cap = used + 3;
    const attempts = await Promise.all(
      Array.from({ length: 10 }, () =>
        reserveSendSlot(sql, { kind: "nudge", exchangeId: MARKER, participantId: null }, capOnly(cap)),
      ),
    );
    expect(attempts.filter((id) => id !== null)).toHaveLength(3);
  });

  it("counts a send whose outcome is unknown (a timeout may still have delivered it)", async () => {
    await sql`insert into email_log (kind, status, exchange_id) values ('nudge', 'uncertain', ${MARKER})`;
    const [{ settled }] = (await sql`select count(*)::int as settled from email_log
      where status in ('sent', 'pending') and created_at >= now() - interval '24 hours'`) as { settled: number }[];
    // Room for exactly one more, but the uncertain send above takes it.
    const slot = await reserveSendSlot(sql, { kind: "nudge", exchangeId: MARKER, participantId: null }, capOnly(settled + 1));
    expect(slot).toBeNull();
  });
});
