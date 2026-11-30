/**
 * Runs against the real database, so it is skipped unless DATABASE_URL is set (CI has none). It creates
 * throwaway exchanges and deletes them afterwards.
 */
import { neon } from "@neondatabase/serverless";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { commitDraw, commitRedraw } from "../src/lib/drawing";
import { openReveal, recordStuck } from "../src/lib/giving";

const url = process.env.DATABASE_URL;
const RUN = `test-reveal-${Date.now()}`;
let n = 0;

describe.skipIf(!url)("the reveal and I'm stuck (database)", () => {
  const sql = neon(url ?? "postgres://unused");
  let EX = "";
  let ids: string[] = [];
  const store = (seed: string) => ({
    participantIds: ids,
    exclusions: [],
    mode: "one-way" as const,
    seed,
    assignment: { [ids[0]]: ids[1], [ids[1]]: ids[2], [ids[2]]: ids[0] },
    drawnAt: Date.now(),
  });

  beforeEach(async () => {
    EX = `${RUN}-${++n}`;
    ids = [`${EX}-ana`, `${EX}-bo`, `${EX}-cy`];
    await sql`insert into exchanges (id, name, organizer_email, party_at, draw_at, time_zone, budget_min, budget_max, join_code)
      values (${EX}, 'test', 'o@example.test', now() + interval '20 days', now() + interval '10 days', 'UTC', 1, 2, ${`v${Date.now() % 1e8}${n}`.slice(0, 10)})`;
    await sql`insert into participants (id, exchange_id, name, email) values
      (${ids[0]}, ${EX}, 'Ana', 'ana@example.test'), (${ids[1]}, ${EX}, 'Bo', 'bo@example.test'), (${ids[2]}, ${EX}, 'Cy', 'cy@example.test')`;
  });

  afterAll(async () => {
    await sql`delete from exchanges where id like ${`${RUN}-%`}`;
  });

  it("does nothing before the draw", async () => {
    expect(await openReveal(sql, EX, ids[0])).toBe(false);
    expect(await recordStuck(sql, EX, ids[0])).toBe(false);
  });

  it("redraw is refused after a reveal", async () => {
    await commitDraw(sql, EX, store("s1"));
    expect(await openReveal(sql, EX, ids[0])).toBe(true);
    expect(await openReveal(sql, EX, ids[0])).toBe(true); // a second tap is fine
    expect(await commitRedraw(sql, EX, store("s2"))).toBe("locked");
  });

  it("only opens the reveal for someone in this exchange", async () => {
    await commitDraw(sql, EX, store("s1"));
    expect(await openReveal(sql, EX, "someone-else")).toBe(false);
  });

  it("recordStuck logs every tap and sets the flag once", async () => {
    await commitDraw(sql, EX, store("s1"));
    expect(await recordStuck(sql, EX, ids[0])).toBe(false); // not opened yet
    await openReveal(sql, EX, ids[0]);
    expect(await recordStuck(sql, EX, ids[0])).toBe(true);
    const [first] = (await sql`select stuck_at from participants where id = ${ids[0]}`) as { stuck_at: Date }[];
    expect(await recordStuck(sql, EX, ids[0])).toBe(true);
    const [second] = (await sql`select stuck_at from participants where id = ${ids[0]}`) as { stuck_at: Date }[];
    expect(second.stuck_at).toEqual(first.stuck_at);
    const taps = (await sql`select count(*)::int as n from stuck_taps where participant_id = ${ids[0]}`) as { n: number }[];
    expect(taps[0].n).toBe(2);
  });
});
