/**
 * Runs against the real database, so it is skipped unless DATABASE_URL is set (CI has none). It creates
 * throwaway exchanges and deletes them afterwards.
 */
import { neon } from "@neondatabase/serverless";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { addExclusion, insertParticipant, removeExclusion, removeParticipant } from "../src/lib/roster";

const url = process.env.DATABASE_URL;
const RUN = `test-roster-${Date.now()}`;
let n = 0;

describe.skipIf(!url)("roster changes (database)", () => {
  const sql = neon(url ?? "postgres://unused");
  let EX = "";
  const pid = (name: string) => `${EX}-${name}`;

  beforeEach(async () => {
    EX = `${RUN}-${++n}`;
    await sql`insert into exchanges (id, name, organizer_email, organizer_participant_id, party_at, draw_at, time_zone, budget_min, budget_max, join_code)
      values (${EX}, 'test', 'o@example.test', ${`${EX}-ana`}, now() + interval '20 days', now() + interval '10 days', 'UTC', 1, 2, ${`r${Date.now() % 1e8}${n}`.slice(0, 10)})`;
    await sql`insert into participants (id, exchange_id, name, email) values
      (${pid("ana")}, ${EX}, 'Ana', 'ana@example.test'), (${pid("bo")}, ${EX}, 'Bo', 'bo@example.test'), (${pid("cy")}, ${EX}, 'Cy', 'cy@example.test')`;
  });

  afterAll(async () => {
    await sql`delete from exchanges where id like ${`${RUN}-%`}`;
  });

  const pairs = async () =>
    (await sql`select a, b from exclusions where exchange_id = ${EX} order by a, b`) as { a: string; b: string }[];
  const drawn = () => sql`update exchanges set assignment = '{"x":"y"}'::jsonb where id = ${EX}`;

  it("stores a pair once, whichever way round it was added", async () => {
    expect(await addExclusion(sql, EX, pid("bo"), pid("ana"))).toBe("ok");
    expect(await addExclusion(sql, EX, pid("ana"), pid("bo"))).toBe("ok");
    expect(await pairs()).toEqual([{ a: pid("ana"), b: pid("bo") }]);
    expect(await removeExclusion(sql, EX, pid("bo"), pid("ana"))).toBe("ok");
    expect(await pairs()).toEqual([]);
  });

  it("refuses a pair with someone outside the exchange, or with themselves", async () => {
    expect(await addExclusion(sql, EX, pid("ana"), "someone-else")).toBe("missing");
    expect(await addExclusion(sql, EX, pid("ana"), pid("ana"))).toBe("missing");
    expect(await pairs()).toEqual([]);
  });

  it("removes a person with their pairs, and the organizer's own row link", async () => {
    await addExclusion(sql, EX, pid("ana"), pid("cy"));
    expect(await removeParticipant(sql, EX, pid("ana"))).toBe("ok");
    const left = (await sql`select id from participants where exchange_id = ${EX} order by id`) as { id: string }[];
    expect(left.map((r) => r.id)).toEqual([pid("bo"), pid("cy")]);
    expect(await pairs()).toEqual([]);
    const [ex] = (await sql`select organizer_participant_id from exchanges where id = ${EX}`) as {
      organizer_participant_id: string | null;
    }[];
    expect(ex.organizer_participant_id).toBeNull();
    expect(await removeParticipant(sql, EX, pid("ana"))).toBe("missing");
  });

  it("adds a joiner, reports a repeat email, and refuses once names are drawn (join is refused once drawn)", async () => {
    expect(await insertParticipant(sql, EX, { id: pid("di"), name: "Di", email: "di@example.test" })).toBe("ok");
    expect(await insertParticipant(sql, EX, { id: pid("di2"), name: "Di", email: "di@example.test" })).toBe("exists");
    await drawn();
    expect(await insertParticipant(sql, EX, { id: pid("ed"), name: "Ed", email: "ed@example.test" })).toBe("drawn");
    const people = (await sql`select count(*)::int as n from participants where exchange_id = ${EX}`) as { n: number }[];
    expect(people[0].n).toBe(4);
  });

  it("changes nothing once names are drawn", async () => {
    await addExclusion(sql, EX, pid("ana"), pid("bo"));
    await drawn();
    expect(await addExclusion(sql, EX, pid("bo"), pid("cy"))).toBe("drawn");
    expect(await removeExclusion(sql, EX, pid("ana"), pid("bo"))).toBe("drawn");
    expect(await removeParticipant(sql, EX, pid("cy"))).toBe("drawn");
    expect(await pairs()).toEqual([{ a: pid("ana"), b: pid("bo") }]);
  });
});
