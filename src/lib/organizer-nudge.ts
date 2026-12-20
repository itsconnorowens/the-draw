import "server-only";
import { eq } from "drizzle-orm";
import { db, sqlClient } from "@/db/client";
import { linkTokens } from "@/db/schema";
import { organizerNudgeEmail } from "@/emails/templates";
import { sendEmail } from "./email";
import { mintLink } from "./exchange";
import type { Sql } from "./exchange-lock";
import {
  ORGANIZER_NUDGE_AFTER_HOURS,
  ORGANIZER_NUDGES_PER_RUN,
  organizerNudgeDue,
} from "./organizer-nudge-rule";
import { siteUrl } from "./site";
import { formatInstant } from "./time";
import { hashToken } from "./tokens";

/** A reminder Resend keeps refusing stops being retried after this many tries (no retry loops). */
const NUDGE_TRIES = 3;

export type OrganizerNudgeOutcome = { sent: number; notSent: number };

interface Candidate {
  id: string;
  name: string;
  organizer_email: string;
  organizer_participant_id: string | null;
  join_code: string;
  time_zone: string;
  created_at: Date;
  draw_at: Date;
  drawn_at: Date | null;
  participant_ids: string[] | null;
  /** Null when the organizer isn't taking part. */
  organizer_answered: boolean | null;
}

/**
 * Exchanges whose organizer may be due the one reminder: made N hours ago or more, not drawn, the draw
 * ahead, never claimed for this email, and fewer than `NUDGE_TRIES` refused sends. The 0-or-1-people
 * check is `organizerNudgeDue`'s, on the ids returned with each.
 */
async function candidates(sql: Sql, now: number): Promise<Candidate[]> {
  const at = new Date(now).toISOString();
  return (await sql`select e.id, e.name, e.organizer_email, e.organizer_participant_id, e.join_code, e.time_zone,
      e.created_at, e.draw_at, e.drawn_at,
      (select array_agg(p.id) from participants p where p.exchange_id = e.id) as participant_ids,
      (select p.answers is not null from participants p where p.id = e.organizer_participant_id) as organizer_answered
    from exchanges e
    where e.drawn_at is null and e.draw_at > ${at}::timestamptz
      and e.created_at <= ${at}::timestamptz - make_interval(hours => ${ORGANIZER_NUDGE_AFTER_HOURS})
      and (select count(*) from participants p where p.exchange_id = e.id) <= 1
      and not exists (select 1 from organizer_nudges n where n.exchange_id = e.id)
      and (select count(*) from email_log l
        where l.exchange_id = e.id and l.kind = 'organizer-nudge' and l.status = 'failed') < ${NUDGE_TRIES}
    order by e.created_at
    limit ${ORGANIZER_NUDGES_PER_RUN}`) as Candidate[];
}

/** Claims the exchange's one reminder. False when another run already has it. */
async function claim(sql: Sql, exchangeId: string): Promise<boolean> {
  const rows =
    await sql`insert into organizer_nudges (exchange_id) values (${exchangeId})
    on conflict (exchange_id) do nothing returning exchange_id`;
  return rows.length > 0;
}

async function release(sql: Sql, exchangeId: string): Promise<void> {
  await sql`delete from organizer_nudges where exchange_id = ${exchangeId}`;
}

/**
 * The hourly run's organizer reminders, at most `ORGANIZER_NUDGES_PER_RUN`. Each exchange is claimed
 * before its email goes, so it gets at most one. A capped or refused send gives the claim back (it didn't
 * go) and is tried again next hour, up to `NUDGE_TRIES` refusals; an uncertain one keeps it, because it
 * may have gone.
 */
export async function sendDueOrganizerNudges(
  now: number,
): Promise<OrganizerNudgeOutcome> {
  const sql = sqlClient();
  const outcome: OrganizerNudgeOutcome = { sent: 0, notSent: 0 };
  for (const c of await candidates(sql, now)) {
    const joined = organizerNudgeDue(
      {
        createdAt: c.created_at.getTime(),
        drawAt: c.draw_at.getTime(),
        drawnAt: c.drawn_at?.getTime() ?? null,
        participantIds: c.participant_ids ?? [],
        organizerParticipantId: c.organizer_participant_id,
      },
      now,
    );
    if (joined === null || !(await claim(sql, c.id))) continue;
    const token = await mintLink("organizer", c.id, null);
    const status = await sendEmail({
      kind: "organizer-nudge",
      to: c.organizer_email,
      ...organizerNudgeEmail({
        exchangeName: c.name,
        joined,
        joinUrl: siteUrl(`/j/${c.join_code}`),
        organizerUrl: siteUrl(`/o/${token}`),
        drawLabel: formatInstant(c.draw_at.getTime(), c.time_zone, "long"),
        drawDate: formatInstant(c.draw_at.getTime(), c.time_zone, "dateOrdinal"),
        ownAnswersUrl:
          c.organizer_answered === false ? siteUrl(`/o/${token}/me`) : null,
      }),
      exchangeId: c.id,
      participantId: null,
    });
    if (status === "sent" || status === "uncertain") {
      outcome.sent += status === "sent" ? 1 : 0;
      outcome.notSent += status === "uncertain" ? 1 : 0;
      continue;
    }
    // Didn't go: drop the link it carried and give the claim back for a later run.
    await db()
      .delete(linkTokens)
      .where(eq(linkTokens.tokenHash, hashToken(token)));
    await release(sql, c.id);
    outcome.notSent += 1;
    if (status === "capped") break;
  }
  return outcome;
}
