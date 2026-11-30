import { withExchangeLock, type Sql } from "./exchange-lock";

/**
 * Records the tap on "Show me who I drew" (Connor's tap-to-reveal, 2026-11-30): from then on redraws are
 * locked. Under the exchange lock, so it can't interleave with a redraw: the giver reads the assignment
 * only after this commits, and it can't change after that. False before the draw or for a stranger.
 */
export async function openReveal(sql: Sql, exchangeId: string, participantId: string): Promise<boolean> {
  const [opened] = await withExchangeLock(sql, exchangeId, (tx) => [
    tx`update participants set reveal_opened_at = coalesce(reveal_opened_at, now())
      where id = ${participantId} and exchange_id = ${exchangeId}
        and (select assignment from exchanges where id = ${exchangeId}) is not null
      returning id`,
  ]);
  return opened.length > 0;
}

/**
 * Logs one "I'm stuck" tap and sets the giver's stuck flag the first time, which is what makes the core
 * show the hidden wish. Only after they've opened their reveal.
 */
export async function recordStuck(sql: Sql, exchangeId: string, participantId: string): Promise<boolean> {
  const [tapped] = (await sql.transaction((tx) => [
    tx`insert into stuck_taps (exchange_id, participant_id)
      select ${exchangeId}, ${participantId}
      where exists (select 1 from participants
        where id = ${participantId} and exchange_id = ${exchangeId} and reveal_opened_at is not null)
      returning id`,
    tx`update participants set stuck_at = coalesce(stuck_at, now())
      where id = ${participantId} and exchange_id = ${exchangeId} and reveal_opened_at is not null`,
  ])) as Record<string, unknown>[][];
  return tapped.length > 0;
}
