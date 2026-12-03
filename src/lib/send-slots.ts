import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { EmailKind } from "../db/schema";
import type { SendLimits } from "./email-config";

type Sql = NeonQueryFunction<false, false>;

/** Any fixed number; every reservation takes this advisory lock, so they happen one at a time. */
const SEND_LOCK = 7_274_401;

/** Kinds sent once to people already in an exchange; they don't count against its daily budget. */
const UNBUDGETED: readonly EmailKind[] = ["reveal", "reminder"];

/**
 * How much of the cap this kind may use (src/lib/email-config.ts sendLimits): `total`, the app-wide
 * sends in 24 hours below which it may go, and `perExchange`, its exchange's budgeted sends in 24 hours
 * below which it may go (null: no per-exchange limit). Only a reveal may use the reserved slots.
 */
export function slotRule(kind: EmailKind, limits: SendLimits): { total: number; perExchange: number | null } {
  return {
    total: kind === "reveal" ? limits.cap : limits.cap - limits.revealReserve,
    perExchange: UNBUDGETED.includes(kind) ? null : limits.exchangeBudget,
  };
}

/**
 * Claims one send against the daily cap and returns its `pending` email_log row id, or null when the
 * cap (or this kind's share of it, `slotRule`) is reached. The counts and the insert run in one
 * transaction behind an advisory lock, so requests arriving together can't all see room and all go
 * through. A row left `pending` (the process died mid-send) or `uncertain` (Resend didn't answer in
 * time, so it may have delivered) keeps counting, which errs on the side of sending less.
 */
export async function reserveSendSlot(
  sql: Sql,
  email: { kind: EmailKind; exchangeId: string | null; participantId: string | null },
  limits: SendLimits,
): Promise<number | null> {
  const rule = slotRule(email.kind, limits);
  const [, rows] = (await sql.transaction((tx) => [
    tx`select pg_advisory_xact_lock(${SEND_LOCK})`,
    tx`insert into email_log (kind, status, exchange_id, participant_id)
      select ${email.kind}, 'pending', ${email.exchangeId}, ${email.participantId}
      where (select count(*) from email_log
        where status in ('sent', 'pending', 'uncertain') and created_at >= now() - interval '24 hours') < ${rule.total}
      and (${rule.perExchange}::int is null or ${email.exchangeId}::text is null or (select count(*) from email_log
        where status in ('sent', 'pending', 'uncertain') and created_at >= now() - interval '24 hours'
        and exchange_id = ${email.exchangeId} and not (kind = any(${UNBUDGETED}::text[]))) < ${rule.perExchange})
      returning id`,
  ])) as [unknown, { id: number }[]];
  return rows[0]?.id ?? null;
}
