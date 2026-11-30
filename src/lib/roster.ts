import { withExchangeLock, type Sql } from "./exchange-lock";
import { orderedPair } from "./pairs";

/** `drawn`: names have been drawn, so nothing about who's in can change. */
export type RosterResult = "ok" | "drawn" | "missing";

type DrawnRow = { drawn: boolean };
const isDrawn = (rows: Record<string, unknown>[]) => (rows[0] as DrawnRow | undefined)?.drawn;

/** Marks two people as unable to draw each other, either way. Adding a pair twice is fine. */
export async function addExclusion(sql: Sql, exchangeId: string, x: string, y: string): Promise<RosterResult> {
  if (x === y) return "missing";
  const { a, b } = orderedPair(x, y);
  const [state] = await withExchangeLock(sql, exchangeId, (tx) => [
    tx`select (assignment is not null) as drawn,
        (select count(*)::int from participants where exchange_id = ${exchangeId} and id in (${a}, ${b})) as found
      from exchanges where id = ${exchangeId}`,
    tx`insert into exclusions (exchange_id, a, b)
      select ${exchangeId}, ${a}, ${b}
      where (select assignment from exchanges where id = ${exchangeId}) is null
        and (select count(*) from participants where exchange_id = ${exchangeId} and id in (${a}, ${b})) = 2
      on conflict do nothing`,
  ]);
  const row = state[0] as (DrawnRow & { found: number }) | undefined;
  if (!row) return "missing";
  if (row.drawn) return "drawn";
  return row.found === 2 ? "ok" : "missing";
}

export async function removeExclusion(sql: Sql, exchangeId: string, x: string, y: string): Promise<RosterResult> {
  const { a, b } = orderedPair(x, y);
  const [state] = await withExchangeLock(sql, exchangeId, (tx) => [
    tx`select (assignment is not null) as drawn from exchanges where id = ${exchangeId}`,
    tx`delete from exclusions
      where exchange_id = ${exchangeId} and a = ${a} and b = ${b}
        and (select assignment from exchanges where id = ${exchangeId}) is null`,
  ]);
  const drawn = isDrawn(state);
  return drawn === undefined ? "missing" : drawn ? "drawn" : "ok";
}

/**
 * Takes someone out before the draw (Connor's choice, 2026-11-30). Their links, pairs, nudges and taps go
 * with them (foreign keys cascade); if it was the organizer's own row, the organizer stops taking part.
 */
export async function removeParticipant(sql: Sql, exchangeId: string, participantId: string): Promise<RosterResult> {
  const [state, , deleted] = await withExchangeLock(sql, exchangeId, (tx) => [
    tx`select (assignment is not null) as drawn from exchanges where id = ${exchangeId}`,
    tx`update exchanges set organizer_participant_id = null
      where id = ${exchangeId} and organizer_participant_id = ${participantId} and assignment is null`,
    tx`delete from participants
      where id = ${participantId} and exchange_id = ${exchangeId}
        and (select assignment from exchanges where id = ${exchangeId}) is null
      returning id`,
  ]);
  if (isDrawn(state)) return "drawn";
  return deleted.length > 0 ? "ok" : "missing";
}

/** Adds a joiner unless names are drawn. `exists`: that email is already in this exchange. */
export async function insertParticipant(
  sql: Sql,
  exchangeId: string,
  person: { id: string; name: string; email: string },
): Promise<"ok" | "exists" | "drawn" | "missing"> {
  const [state, inserted] = await withExchangeLock(sql, exchangeId, (tx) => [
    tx`select (assignment is not null) as drawn from exchanges where id = ${exchangeId}`,
    tx`insert into participants (id, exchange_id, name, email)
      select ${person.id}, ${exchangeId}, ${person.name}, ${person.email}
      where (select assignment from exchanges where id = ${exchangeId}) is null
      on conflict (exchange_id, email) do nothing
      returning id`,
  ]);
  const drawn = isDrawn(state);
  if (drawn === undefined) return "missing";
  if (drawn) return "drawn";
  return inserted.length > 0 ? "ok" : "exists";
}
