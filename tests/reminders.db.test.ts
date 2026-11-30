/**
 * Runs against the real database, so it is skipped unless DATABASE_URL is set (CI has none). It creates
 * throwaway exchanges and deletes them afterwards.
 */
import { neon } from "@neondatabase/serverless";
import { afterAll, describe, expect, it } from "vitest";
import { dueReminders, unreminded } from "../src/lib/reminders";

const url = process.env.DATABASE_URL;
const RUN = `test-reminders-${Date.now()}`;
const DAY = 86_400_000;
let n = 0;

describe.skipIf(!url)("dueReminders (database)", () => {
  const sql = neon(url ?? "postgres://unused");
  const now = Date.now();

  /** An exchange with two people; `drawnAt` null means not drawn. Returns the exchange id. */
  async function exchange(opts: { partyIn: number; drawnAgo: number | null }) {
    const ex = `${RUN}-${++n}`;
    const party = new Date(now + opts.partyIn);
    const drawn = opts.drawnAgo === null ? null : new Date(now - opts.drawnAgo);
    await sql`insert into exchanges (id, name, organizer_email, party_at, draw_at, time_zone, budget_min, budget_max, join_code, assignment, drawn_at)
      values (${ex}, 'test', 'o@example.test', ${party}, ${new Date(now - DAY)}, 'UTC', 1, 2, ${`m${now % 1e8}${n}`.slice(0, 10)},
        ${drawn ? JSON.stringify({ [`${ex}-a`]: `${ex}-b`, [`${ex}-b`]: `${ex}-a` }) : null}::jsonb, ${drawn})`;
    await sql`insert into participants (id, exchange_id, name, email, reveal_sent_at) values
      (${`${ex}-a`}, ${ex}, 'A', 'a@example.test', ${drawn}), (${`${ex}-b`}, ${ex}, 'B', 'b@example.test', ${drawn})`;
    return ex;
  }

  afterAll(async () => {
    await sql`delete from exchanges where id like ${`${RUN}-%`}`;
    await sql`delete from email_log where exchange_id like ${`${RUN}-%`}`;
  });

  it("picks givers whose reminder time has come, and nobody else", async () => {
    const dueNow = await exchange({ partyIn: 5 * DAY, drawnAgo: DAY }); // party - 7 days is past: due since the draw
    const later = await exchange({ partyIn: 20 * DAY, drawnAgo: DAY }); // due in 13 days
    const notDrawn = await exchange({ partyIn: 5 * DAY, drawnAgo: null });
    const partyOver = await exchange({ partyIn: -DAY, drawnAgo: 10 * DAY });
    const reminded = await exchange({ partyIn: 5 * DAY, drawnAgo: DAY });
    await sql`update participants set reminder_sent_at = now() where id = ${`${reminded}-a`}`;
    const failing = await exchange({ partyIn: 5 * DAY, drawnAgo: DAY });
    for (let i = 0; i < 3; i++) {
      await sql`insert into email_log (kind, status, exchange_id, participant_id) values ('reminder', 'failed', ${failing}, ${`${failing}-a`})`;
    }
    // A reminder only ever follows the "Your draw is ready" email: this one's reveal hasn't gone.
    const revealUnsent = await exchange({ partyIn: 5 * DAY, drawnAgo: DAY });
    await sql`update participants set reveal_sent_at = null where exchange_id = ${revealUnsent}`;

    const due = (await dueReminders(sql, now)).filter((d) => d.exchangeId.startsWith(RUN));
    const ids = due.map((d) => d.participantId).sort();
    expect(ids).toEqual([`${dueNow}-a`, `${dueNow}-b`, `${reminded}-b`, `${failing}-b`].sort());
    expect(ids.some((id) => id.startsWith(later) || id.startsWith(notDrawn) || id.startsWith(partyOver))).toBe(false);
    expect(ids.some((id) => id.startsWith(revealUnsent))).toBe(false);
    expect(await unreminded(sql, revealUnsent)).toEqual([]);
    expect(await unreminded(sql, dueNow)).toEqual([`${dueNow}-a`, `${dueNow}-b`]);

    // Six days before the later party, its givers are due too.
    const sixDaysBefore = now + 14 * DAY;
    const laterDue = (await dueReminders(sql, sixDaysBefore)).filter((d) => d.exchangeId === later);
    expect(laterDue.map((d) => d.participantId).sort()).toEqual([`${later}-a`, `${later}-b`]);
  });
});
