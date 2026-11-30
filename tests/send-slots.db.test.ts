/**
 * Runs against the real database, so it is skipped unless DATABASE_URL is set (CI has none). Locally:
 *   DATABASE_URL="$(grep ^DATABASE_URL= .env.local | cut -d= -f2- | tr -d '"')" npx vitest run tests/send-slots.db.test.ts
 * It reserves a few slots and deletes its own rows afterwards.
 */
import { neon } from "@neondatabase/serverless";
import { afterAll, describe, expect, it } from "vitest";
import { reserveSendSlot } from "../src/lib/send-slots";

const url = process.env.DATABASE_URL;
const MARKER = `test-send-slots-${Date.now()}`;

describe.skipIf(!url)("reserveSendSlot (database)", () => {
  const sql = neon(url ?? "postgres://unused");

  afterAll(async () => {
    await sql`delete from email_log where exchange_id = ${MARKER}`;
  });

  it("never grants more slots than the cap, even when requests arrive together", async () => {
    const [{ used }] = (await sql`select count(*)::int as used from email_log
      where status in ('sent', 'pending') and created_at >= now() - interval '24 hours'`) as { used: number }[];
    const cap = used + 3;
    const attempts = await Promise.all(
      Array.from({ length: 10 }, () =>
        reserveSendSlot(sql, { kind: "nudge", exchangeId: MARKER, participantId: null }, cap),
      ),
    );
    expect(attempts.filter((id) => id !== null)).toHaveLength(3);
  });

  it("counts a send whose outcome is unknown (a timeout may still have delivered it)", async () => {
    await sql`insert into email_log (kind, status, exchange_id) values ('nudge', 'uncertain', ${MARKER})`;
    const [{ settled }] = (await sql`select count(*)::int as settled from email_log
      where status in ('sent', 'pending') and created_at >= now() - interval '24 hours'`) as { settled: number }[];
    // Room for exactly one more, but the uncertain send above takes it.
    const slot = await reserveSendSlot(sql, { kind: "nudge", exchangeId: MARKER, participantId: null }, settled + 1);
    expect(slot).toBeNull();
  });
});
