/**
 * Runs against the real database, so it is skipped unless DATABASE_URL is set (CI has none). It creates
 * throwaway exchanges and deletes them afterwards.
 */
import { neon } from "@neondatabase/serverless";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { claimSend, commitDraw, commitRedraw, releaseSend, unsentReveals } from "../src/lib/drawing";
import { addExclusion, insertParticipant } from "../src/lib/roster";

const url = process.env.DATABASE_URL;
const RUN = `test-drawing-${Date.now()}`;
let n = 0;

describe.skipIf(!url)("storing the draw (database)", () => {
  const sql = neon(url ?? "postgres://unused");
  let EX = "";
  let ids: string[] = [];
  const pid = (name: string) => `${EX}-${name}`;
  const ring = () => ({ [ids[0]]: ids[1], [ids[1]]: ids[2], [ids[2]]: ids[0] });
  const input = (over: Partial<Parameters<typeof commitDraw>[2]> = {}) => ({
    participantIds: ids,
    exclusions: [] as { a: string; b: string }[],
    mode: "one-way" as const,
    seed: "seed-1",
    assignment: ring(),
    drawnAt: Date.now(),
    ...over,
  });

  beforeEach(async () => {
    EX = `${RUN}-${++n}`;
    await sql`insert into exchanges (id, name, organizer_email, party_at, draw_at, time_zone, budget_min, budget_max, join_code)
      values (${EX}, 'test', 'o@example.test', now() + interval '20 days', now() + interval '10 days', 'UTC', 1, 2, ${`d${Date.now() % 1e8}${n}`.slice(0, 10)})`;
    ids = [pid("ana"), pid("bo"), pid("cy")];
    await sql`insert into participants (id, exchange_id, name, email) values
      (${ids[0]}, ${EX}, 'Ana', 'ana@example.test'), (${ids[1]}, ${EX}, 'Bo', 'bo@example.test'), (${ids[2]}, ${EX}, 'Cy', 'cy@example.test')`;
  });

  afterAll(async () => {
    await sql`delete from exchanges where id like ${`${RUN}-%`}`;
  });

  const stored = async () =>
    ((await sql`select assignment, draw_seed, draw_mode, drawn_at from exchanges where id = ${EX}`) as {
      assignment: Record<string, string> | null;
      draw_seed: string | null;
      draw_mode: string | null;
      drawn_at: Date | null;
    }[])[0];

  it("stores the assignment, seed and mode", async () => {
    expect(await commitDraw(sql, EX, input())).toBe("ok");
    const row = await stored();
    expect(row.assignment).toEqual(ring());
    expect(row.draw_seed).toBe("seed-1");
    expect(row.draw_mode).toBe("one-way");
    expect(row.drawn_at).not.toBeNull();
  });

  it("a second commitDraw is refused", async () => {
    expect(await commitDraw(sql, EX, input())).toBe("ok");
    expect(await commitDraw(sql, EX, input({ seed: "seed-2" }))).toBe("drawn");
    expect((await stored()).draw_seed).toBe("seed-1");
  });

  it("commitDraw refuses when the people changed", async () => {
    await insertParticipant(sql, EX, { id: pid("di"), name: "Di", email: "di@example.test" });
    expect(await commitDraw(sql, EX, input())).toBe("changed");
    expect((await stored()).assignment).toBeNull();
  });

  it("commitDraw refuses when the pairs changed", async () => {
    await addExclusion(sql, EX, ids[0], ids[1]);
    expect(await commitDraw(sql, EX, input())).toBe("changed");
    expect(await commitDraw(sql, EX, input({ exclusions: [{ a: ids[1], b: ids[0] }] }))).toBe("ok");
  });

  it("redraws until someone opens their reveal", async () => {
    expect(await commitRedraw(sql, EX, input())).toBe("changed"); // nothing drawn yet
    await commitDraw(sql, EX, input());
    const swapped = { [ids[0]]: ids[2], [ids[2]]: ids[1], [ids[1]]: ids[0] };
    expect(await commitRedraw(sql, EX, input({ seed: "seed-2", assignment: swapped }))).toBe("ok");
    expect((await stored()).assignment).toEqual(swapped);
    await sql`update participants set reveal_opened_at = now() where id = ${ids[1]}`;
    expect(await commitRedraw(sql, EX, input({ seed: "seed-3" }))).toBe("locked");
    expect((await stored()).draw_seed).toBe("seed-2");
  });

  it("unsentReveals lists only people without a sent reveal", async () => {
    await sql`update participants set reveal_sent_at = now() where id = ${ids[1]}`;
    expect((await unsentReveals(sql, EX)).map((p) => p.id)).toEqual([ids[0], ids[2]]);
  });

  it("claimSend claims each person once, and releaseSend gives it back", async () => {
    const both = await Promise.all([claimSend(sql, ids[0], "reveal"), claimSend(sql, ids[0], "reveal")]);
    expect(both.filter(Boolean)).toHaveLength(1);
    await releaseSend(sql, ids[0], "reveal");
    expect(await claimSend(sql, ids[0], "reveal")).toBe(true);
    expect(await claimSend(sql, ids[0], "reminder")).toBe(true);
    expect(await claimSend(sql, ids[0], "reminder")).toBe(false);
  });
});
