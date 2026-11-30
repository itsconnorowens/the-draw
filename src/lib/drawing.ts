import type { Assignment, DrawMode, Exclusion } from "../core/contract";
import { withExchangeLock, type Sql } from "./exchange-lock";
import { orderedPair } from "./pairs";

export interface DrawToStore {
  /** The people the draw was computed over. */
  readonly participantIds: readonly string[];
  /** The pairs it respected, either way round. */
  readonly exclusions: readonly Exclusion[];
  readonly mode: DrawMode;
  readonly seed: string;
  readonly assignment: Assignment;
  readonly drawnAt: number;
}

const pairKeys = (pairs: readonly Exclusion[]) => pairs.map((e) => orderedPair(e.a, e.b)).map((e) => `${e.a}:${e.b}`);

/**
 * Stores the first draw, only if exactly these people and pairs are in the exchange right now (checked
 * under the exchange lock, so nobody joins, leaves or changes a pair meanwhile). `drawn`: names were already drawn (a double tap, another tab). `changed`:
 * someone joined or left, or a pair changed, since the draw was computed; compute it again.
 */
export async function commitDraw(sql: Sql, exchangeId: string, draw: DrawToStore): Promise<"ok" | "drawn" | "changed"> {
  const ids = [...draw.participantIds];
  const keys = pairKeys(draw.exclusions);
  const [state, updated] = await withExchangeLock(sql, exchangeId, (tx) => [
    tx`select (assignment is not null) as drawn from exchanges where id = ${exchangeId}`,
    tx`update exchanges
      set assignment = ${JSON.stringify(draw.assignment)}::jsonb, draw_seed = ${draw.seed}, draw_mode = ${draw.mode},
        drawn_at = ${new Date(draw.drawnAt).toISOString()}::timestamptz
      where id = ${exchangeId} and assignment is null
        and (select count(*) from participants where exchange_id = ${exchangeId}) = ${ids.length}
        and not exists (select 1 from participants where exchange_id = ${exchangeId} and id <> all(${ids}::text[]))
        and (select count(*) from exclusions where exchange_id = ${exchangeId}) = ${keys.length}
        and not exists (select 1 from exclusions where exchange_id = ${exchangeId} and (a || ':' || b) <> all(${keys}::text[]))
      returning id`,
  ]);
  if ((state[0] as { drawn: boolean } | undefined)?.drawn) return "drawn";
  return updated.length > 0 ? "ok" : "changed";
}

/**
 * Replaces the draw while nobody has opened their reveal (SPEC.md rule 7). Keeps `drawn_at`: the reveal
 * emails went then, and they name nobody, so nothing is re-sent. `locked`: someone has opened theirs.
 */
export async function commitRedraw(sql: Sql, exchangeId: string, draw: DrawToStore): Promise<"ok" | "locked" | "changed"> {
  const ids = [...draw.participantIds];
  const keys = pairKeys(draw.exclusions);
  const [state, updated] = await withExchangeLock(sql, exchangeId, (tx) => [
    tx`select exists (select 1 from participants where exchange_id = ${exchangeId} and reveal_opened_at is not null) as opened`,
    tx`update exchanges
      set assignment = ${JSON.stringify(draw.assignment)}::jsonb, draw_seed = ${draw.seed}, draw_mode = ${draw.mode}
      where id = ${exchangeId} and assignment is not null
        and not exists (select 1 from participants where exchange_id = ${exchangeId} and reveal_opened_at is not null)
        and (select count(*) from participants where exchange_id = ${exchangeId}) = ${ids.length}
        and not exists (select 1 from participants where exchange_id = ${exchangeId} and id <> all(${ids}::text[]))
        and (select count(*) from exclusions where exchange_id = ${exchangeId}) = ${keys.length}
        and not exists (select 1 from exclusions where exchange_id = ${exchangeId} and (a || ':' || b) <> all(${keys}::text[]))
      returning id`,
  ]);
  if ((state[0] as { opened: boolean } | undefined)?.opened) return "locked";
  return updated.length > 0 ? "ok" : "changed";
}

/** People whose "Your draw is ready" email hasn't gone, in join order. */
export async function unsentReveals(sql: Sql, exchangeId: string): Promise<{ id: string; name: string; email: string }[]> {
  return (await sql`select id, name, email from participants
    where exchange_id = ${exchangeId} and reveal_sent_at is null order by seq`) as { id: string; name: string; email: string }[];
}

/**
 * Claims one person's reveal or reminder email before sending it, so a double tap or an overlapping run
 * can't send it twice. Returns false when it was already claimed.
 */
export async function claimSend(sql: Sql, participantId: string, what: "reveal" | "reminder"): Promise<boolean> {
  const rows =
    what === "reveal"
      ? await sql`update participants set reveal_sent_at = now() where id = ${participantId} and reveal_sent_at is null returning id`
      : await sql`update participants set reminder_sent_at = now() where id = ${participantId} and reminder_sent_at is null returning id`;
  return rows.length > 0;
}

/** Gives a claim back when the email didn't go (capped or refused), so it can be tried again later. */
export async function releaseSend(sql: Sql, participantId: string, what: "reveal" | "reminder"): Promise<void> {
  if (what === "reveal") await sql`update participants set reveal_sent_at = null where id = ${participantId}`;
  else await sql`update participants set reminder_sent_at = null where id = ${participantId}`;
}
