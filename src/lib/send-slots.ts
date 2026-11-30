import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { EmailKind } from "../db/schema";

type Sql = NeonQueryFunction<false, false>;

/** Any fixed number; every reservation takes this advisory lock, so they happen one at a time. */
const SEND_LOCK = 7_274_401;

/**
 * Claims one send against the daily cap and returns its `pending` email_log row id, or null when the
 * cap is reached. The count and the insert run in one transaction behind an advisory lock, so
 * requests arriving together can't all see room and all go through. A row left `pending` (the
 * process died mid-send) or `uncertain` (Resend didn't answer in time, so it may have delivered)
 * keeps counting, which errs on the side of sending less.
 */
export async function reserveSendSlot(
  sql: Sql,
  email: { kind: EmailKind; exchangeId: string | null; participantId: string | null },
  cap: number,
): Promise<number | null> {
  const [, rows] = (await sql.transaction((tx) => [
    tx`select pg_advisory_xact_lock(${SEND_LOCK})`,
    tx`insert into email_log (kind, status, exchange_id, participant_id)
      select ${email.kind}, 'pending', ${email.exchangeId}, ${email.participantId}
      where (select count(*) from email_log
        where status in ('sent', 'pending', 'uncertain') and created_at >= now() - interval '24 hours') < ${cap}
      returning id`,
  ])) as [unknown, { id: number }[]];
  return rows[0]?.id ?? null;
}
