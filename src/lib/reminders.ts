import { reminderAt } from "../core";
import type { Sql } from "./exchange-lock";

/** A reminder that keeps being refused stops being retried after this many tries (no retry loops). */
export const REMINDER_TRIES = 3;

export interface DueReminder {
  readonly exchangeId: string;
  readonly participantId: string;
}

/**
 * Givers whose gift-receipt and budget reminder is due at `now`: names drawn, their reveal email gone,
 * the party still ahead, the core's `reminderAt` passed, not reminded yet, and fewer than
 * `REMINDER_TRIES` refused sends.
 */
export async function dueReminders(sql: Sql, now: number): Promise<DueReminder[]> {
  const rows = (await sql`select p.id as participant_id, e.id as exchange_id, e.drawn_at, e.party_at
    from participants p join exchanges e on e.id = p.exchange_id
    where e.assignment is not null and e.drawn_at is not null and e.party_at > ${new Date(now).toISOString()}::timestamptz
      and p.reminder_sent_at is null and p.reveal_sent_at is not null
      and (select count(*) from email_log l
        where l.participant_id = p.id and l.kind = 'reminder' and l.status = 'failed') < ${REMINDER_TRIES}
    order by e.id, p.seq`) as { participant_id: string; exchange_id: string; drawn_at: Date; party_at: Date }[];
  return rows
    .filter((r) => reminderAt({ drawnAt: r.drawn_at.getTime(), partyAt: r.party_at.getTime() }) <= now)
    .map((r) => ({ exchangeId: r.exchange_id, participantId: r.participant_id }));
}

/**
 * People in one exchange who haven't had the reminder yet, in join order. A reminder only ever follows
 * the "Your draw is ready" email, so anyone whose reveal email hasn't gone waits for that first.
 */
export async function unreminded(sql: Sql, exchangeId: string): Promise<string[]> {
  const rows = (await sql`select id from participants
    where exchange_id = ${exchangeId} and reminder_sent_at is null and reveal_sent_at is not null
    order by seq`) as { id: string }[];
  return rows.map((r) => r.id);
}

/**
 * True when the gift-receipt and budget reminder is due at the draw itself (the party is within 7 days
 * of it). Then the reveal email carries the receipt line and counts as the reminder, so nobody gets two
 * emails at once (design note, 2026-11-30).
 */
export function revealCarriesReminder(input: { drawnAt: number; partyAt: number }): boolean {
  return reminderAt(input) === input.drawnAt;
}
