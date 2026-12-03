/**
 * Runs against the real database, so it is skipped unless DATABASE_URL is set (CI has none). Locally:
 *   DATABASE_URL="$(grep ^DATABASE_URL= .env.local | cut -d= -f2- | tr -d '"')" npx vitest run tests/send-slots.db.test.ts
 * It reserves a few slots and deletes its own rows afterwards (every exchange id starts with MARKER).
 */
import { neon } from "@neondatabase/serverless";
import { afterAll, describe, expect, it } from "vitest";
import type { EmailKind } from "../src/db/schema";
import type { SendLimits } from "../src/lib/email-config";
import { reserveSendSlot } from "../src/lib/send-slots";

const url = process.env.DATABASE_URL;
const MARKER = `test-send-slots-${Date.now()}`;
/** Each test sends as its own exchanges, so one test's sends never count against another's budget. */
const exchange = (name: string) => `${MARKER}-${name}`;

/** Only the cap: no reserve, and a budget too large to matter. */
const capOnly = (cap: number): SendLimits => ({ cap, revealReserve: 0, exchangeBudget: 100_000 });

describe.skipIf(!url)("reserveSendSlot (database)", () => {
  const sql = neon(url ?? "postgres://unused");
  const reserve = (kind: EmailKind, limits: SendLimits, exchangeId: string) =>
    reserveSendSlot(sql, { kind, exchangeId, participantId: null }, limits);
  const used = async () => {
    const [{ n }] = (await sql`select count(*)::int as n from email_log
      where status in ('sent', 'pending', 'uncertain') and created_at >= now() - interval '24 hours'`) as { n: number }[];
    return n;
  };

  afterAll(async () => {
    await sql`delete from email_log where exchange_id like ${`${MARKER}-%`}`;
  });

  it("keeps the reserved slots for reveal emails", async () => {
    const ex = exchange("reserve");
    const limits = { cap: (await used()) + 3, revealReserve: 2, exchangeBudget: 100_000 };
    expect(await reserve("nudge", limits, ex)).not.toBeNull();
    expect(await reserve("nudge", limits, ex)).toBeNull(); // only the reserve is left
    expect(await reserve("reminder", limits, ex)).toBeNull();
    expect(await reserve("reveal", limits, ex)).not.toBeNull();
    expect(await reserve("reveal", limits, ex)).not.toBeNull();
    expect(await reserve("reveal", limits, ex)).toBeNull(); // the whole cap is used
  });

  it("stops one exchange at its daily budget without stopping another, or its reveals and reminders", async () => {
    const [ex, other] = [exchange("budget"), exchange("budget-other")];
    const limits = { cap: (await used()) + 100, revealReserve: 0, exchangeBudget: 2 };
    expect(await reserve("join", limits, ex)).not.toBeNull();
    expect(await reserve("link-again", limits, ex)).not.toBeNull();
    expect(await reserve("join", limits, ex)).toBeNull();
    expect(await reserve("join", limits, other)).not.toBeNull();
    expect(await reserve("reminder", limits, ex)).not.toBeNull();
    expect(await reserve("reveal", limits, ex)).not.toBeNull();
  });

  it("doesn't count an exchange's reveals and reminders against its budget", async () => {
    const ex = exchange("unbudgeted");
    const limits = { cap: (await used()) + 100, revealReserve: 0, exchangeBudget: 2 };
    expect(await reserve("reveal", limits, ex)).not.toBeNull();
    expect(await reserve("reveal", limits, ex)).not.toBeNull();
    expect(await reserve("reminder", limits, ex)).not.toBeNull();
    expect(await reserve("join", limits, ex)).not.toBeNull();
    expect(await reserve("nudge", limits, ex)).not.toBeNull();
    expect(await reserve("join", limits, ex)).toBeNull();
  });

  it("counts an exchange's send whose outcome is unknown against its budget", async () => {
    const ex = exchange("budget-uncertain");
    await sql`insert into email_log (kind, status, exchange_id) values ('join', 'uncertain', ${ex})`;
    const limits = { cap: (await used()) + 100, revealReserve: 0, exchangeBudget: 1 };
    expect(await reserve("join", limits, ex)).toBeNull();
  });

  it("counts the last 24 hours, for both the cap and the budget", async () => {
    const [old, recent] = [exchange("window-old"), exchange("window-recent")];
    await sql`insert into email_log (kind, status, exchange_id, created_at) values
      ('join', 'sent', ${old}, now() - interval '25 hours'),
      ('join', 'sent', ${recent}, now() - interval '23 hours')`;
    const budgetOne = { cap: (await used()) + 100, revealReserve: 0, exchangeBudget: 1 };
    expect(await reserve("join", budgetOne, recent)).toBeNull(); // 23 hours ago still counts
    expect(await reserve("join", budgetOne, old)).not.toBeNull(); // 25 hours ago doesn't
    // The cap counts the 23-hour-old send too, so a cap of exactly what is used leaves no room.
    expect(await reserve("nudge", capOnly(await used()), exchange("window-cap"))).toBeNull();
  });

  it("never grants more slots than the cap, even when requests arrive together", async () => {
    // Counts what the reservation counts, `uncertain` included, so exactly three slots are free.
    const cap = (await used()) + 3;
    const attempts = await Promise.all(
      Array.from({ length: 10 }, () =>
        reserve("nudge", capOnly(cap), exchange("race")),
      ),
    );
    expect(attempts.filter((id) => id !== null)).toHaveLength(3);
  });

  it("counts a send whose outcome is unknown (a timeout may still have delivered it)", async () => {
    const ex = exchange("uncertain");
    await sql`insert into email_log (kind, status, exchange_id) values ('nudge', 'uncertain', ${ex})`;
    const [{ settled }] = (await sql`select count(*)::int as settled from email_log
      where status in ('sent', 'pending') and created_at >= now() - interval '24 hours'`) as { settled: number }[];
    // Room for exactly one more, but the uncertain send above takes it.
    const slot = await reserve("nudge", capOnly(settled + 1), ex);
    expect(slot).toBeNull();
  });
});
