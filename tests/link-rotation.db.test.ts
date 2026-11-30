/**
 * Runs against the real database, so it is skipped unless DATABASE_URL is set (CI has none). It creates
 * a throwaway exchange and deletes it afterwards.
 */
import { neon } from "@neondatabase/serverless";
import { afterAll, describe, expect, it } from "vitest";
import { retireOtherLinks } from "../src/lib/link-rotation";
import { hashToken, newToken } from "../src/lib/tokens";

const url = process.env.DATABASE_URL;
const EX = `test-rotation-${Date.now()}`;

describe.skipIf(!url)("retireOtherLinks (database)", () => {
  const sql = neon(url ?? "postgres://unused");

  afterAll(async () => {
    await sql`delete from exchanges where id = ${EX}`;
  });

  it("retires every older link for that person, so a link someone else kept stops working", async () => {
    await sql`insert into exchanges (id, name, organizer_email, party_at, draw_at, time_zone, budget_min, budget_max, join_code)
      values (${EX}, 'test', 'o@example.test', now() + interval '20 days', now() + interval '10 days', 'UTC', 1, 2, ${EX.slice(-10)})`;
    await sql`insert into participants (id, exchange_id, name, email) values (${`${EX}-ana`}, ${EX}, 'Ana', 'ana@example.test'),
      (${`${EX}-bo`}, ${EX}, 'Bo', 'bo@example.test')`;
    const squatted = newToken();
    const bos = newToken();
    await sql`insert into link_tokens (token_hash, kind, exchange_id, participant_id) values
      (${hashToken(squatted)}, 'participant', ${EX}, ${`${EX}-ana`}), (${hashToken(bos)}, 'participant', ${EX}, ${`${EX}-bo`})`;

    // The new link exists first (it was just emailed); only then are the older ones retired.
    const fresh = newToken();
    await sql`insert into link_tokens (token_hash, kind, exchange_id, participant_id)
      values (${hashToken(fresh)}, 'participant', ${EX}, ${`${EX}-ana`})`;
    await retireOtherLinks(sql, `${EX}-ana`, fresh);

    const live = (await sql`select token_hash from link_tokens where exchange_id = ${EX}`) as { token_hash: string }[];
    const hashes = live.map((r) => r.token_hash);
    expect(hashes).not.toContain(hashToken(squatted));
    expect(hashes).toContain(hashToken(fresh));
    expect(hashes).toContain(hashToken(bos)); // nobody else's links change
  });
});
