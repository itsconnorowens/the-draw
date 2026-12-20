import "server-only";
import { eq } from "drizzle-orm";
import { db, sqlClient } from "@/db/client";
import { linkTokens, nudges } from "@/db/schema";
import { nudgeEmail, organizerUpdateEmail } from "@/emails/templates";
import { sendEmail } from "./email";
import { mintLink } from "./exchange";
import type { Sql } from "./exchange-lock";
import {
  HAIL_MARY_PER_RUN,
  ORGANIZER_NUDGE_AFTER_HOURS,
  ORGANIZER_NUDGES_PER_RUN,
  hailMaryOn,
  updatePlan,
} from "./organizer-nudge-rule";
import { siteUrl } from "./site";
import { startYourOwnUrl } from "./start-your-own";
import { formatInstant } from "./time";
import { hashToken } from "./tokens";

/** An update Resend keeps refusing stops being retried after this many tries (no retry loops). */
const NUDGE_TRIES = 3;

const DAY = 86_400_000;

export type OrganizerNudgeOutcome = { sent: number; notSent: number };

interface Candidate {
  id: string;
  name: string;
  organizer_email: string;
  organizer_participant_id: string | null;
  join_code: string;
  time_zone: string;
  party_at: Date;
  others: number;
  organizer_answered: boolean;
}

/**
 * Exchanges whose organizer may get the one update, one per address (their exchange with the most people,
 * then the newest): names not drawn, the exchange still ahead, and no update ever claimed for any exchange
 * of that address, nor `NUDGE_TRIES` refused sends for this one. Outside the one-off send, also made N
 * hours ago or more with at most one person in. Addresses at resend.dev are Resend's test sinks: never.
 */
async function candidates(sql: Sql, now: number, hailMary: boolean, limit: number): Promise<Candidate[]> {
  const at = new Date(now).toISOString();
  return (await sql`select * from (
      select distinct on (lower(e.organizer_email)) e.id, e.name, e.organizer_email, e.organizer_participant_id,
        e.join_code, e.time_zone, e.party_at, e.created_at,
        (select count(*) from participants p where p.exchange_id = e.id and p.id is distinct from e.organizer_participant_id)::int as others,
        coalesce((select p.answers is not null from participants p where p.id = e.organizer_participant_id), false) as organizer_answered
      from exchanges e
      where e.drawn_at is null and e.party_at > ${at}::timestamptz
        and e.organizer_email not ilike '%@resend.dev'
        and not exists (select 1 from organizer_nudges n join exchanges o on o.id = n.exchange_id
          where lower(o.organizer_email) = lower(e.organizer_email))
        and (select count(*) from email_log l
          where l.exchange_id = e.id and l.kind = 'organizer-nudge' and l.status = 'failed') < ${NUDGE_TRIES}
        and (${hailMary}::boolean or (
          e.created_at <= ${at}::timestamptz - make_interval(hours => ${ORGANIZER_NUDGE_AFTER_HOURS})
          and (select count(*) from participants p where p.exchange_id = e.id) <= 1))
      order by lower(e.organizer_email),
        (select count(*) from participants p where p.exchange_id = e.id) desc, e.created_at desc
    ) c order by c.created_at limit ${limit}`) as Candidate[];
}

/** Claims the exchange's one update. False when another run already has it. */
async function claim(sql: Sql, exchangeId: string): Promise<boolean> {
  const rows = await sql`insert into organizer_nudges (exchange_id) values (${exchangeId})
    on conflict (exchange_id) do nothing returning exchange_id`;
  return rows.length > 0;
}

async function release(sql: Sql, exchangeId: string): Promise<void> {
  await sql`delete from organizer_nudges where exchange_id = ${exchangeId}`;
}

/**
 * The hourly run's organizer updates: during the one-off send (`hailMaryOn`), every open exchange's
 * organizer and then the people who joined and haven't answered; otherwise the ordinary update, at most
 * `ORGANIZER_NUDGES_PER_RUN`. Each is claimed before its email goes, so it gets at most one. A capped or
 * refused send gives the claim back (it didn't go) and is tried again next hour, up to `NUDGE_TRIES`
 * refusals; an uncertain one keeps it, because it may have gone. A capped send ends the run.
 */
export async function sendDueOrganizerNudges(now: number): Promise<OrganizerNudgeOutcome> {
  const sql = sqlClient();
  const hailMary = hailMaryOn(now);
  const outcome: OrganizerNudgeOutcome = { sent: 0, notSent: 0 };
  for (const c of await candidates(sql, now, hailMary, hailMary ? HAIL_MARY_PER_RUN : ORGANIZER_NUDGES_PER_RUN)) {
    if (!(await claim(sql, c.id))) continue;
    const plan = updatePlan({
      othersJoined: c.others,
      organizerTakesPart: c.organizer_participant_id !== null,
      organizerAnswered: c.organizer_answered,
    });
    const token = await mintLink("organizer", c.id, null);
    const status = await sendEmail({
      kind: "organizer-nudge",
      to: c.organizer_email,
      ...organizerUpdateEmail({
        exchangeName: c.name,
        steps: plan.steps,
        next: plan.next,
        othersJoined: c.others,
        partyDate: formatInstant(c.party_at.getTime(), c.time_zone, "dateOrdinal"),
        joinUrl: siteUrl(`/j/${c.join_code}`),
        organizerUrl: siteUrl(`/o/${token}`),
        ownAnswersUrl: c.organizer_participant_id === null ? null : siteUrl(`/o/${token}/me`),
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
    await db().delete(linkTokens).where(eq(linkTokens.tokenHash, hashToken(token)));
    await release(sql, c.id);
    outcome.notSent += 1;
    if (status === "capped") return outcome;
  }
  if (hailMary) {
    const joiners = await sendJoinerReminders(sql, now);
    outcome.sent += joiners.sent;
    outcome.notSent += joiners.notSent;
  }
  return outcome;
}

interface Joiner {
  id: string;
  name: string;
  email: string;
  last_nudged_at: Date | null;
  exchange_id: string;
  exchange_name: string;
}

/**
 * During the one-off send: the usual reminder to answer, to people who joined an open exchange (not its
 * organizer) and haven't answered, claimed the way the organizer's Nudge button claims it (one a day),
 * so a person the organizer nudged today is skipped. One per address.
 */
async function sendJoinerReminders(sql: Sql, now: number): Promise<OrganizerNudgeOutcome> {
  const at = new Date(now).toISOString();
  const since = new Date(now - DAY).toISOString();
  const rows = (await sql`select distinct on (lower(p.email)) p.id, p.name, p.email, p.last_nudged_at,
      e.id as exchange_id, e.name as exchange_name
    from participants p join exchanges e on e.id = p.exchange_id
    where e.drawn_at is null and e.party_at > ${at}::timestamptz and p.answers is null
      and p.id is distinct from e.organizer_participant_id and p.email not ilike '%@resend.dev'
      and (p.last_nudged_at is null or p.last_nudged_at < ${since}::timestamptz)
    order by lower(p.email), p.joined_at desc
    limit ${HAIL_MARY_PER_RUN}`) as Joiner[];
  const outcome: OrganizerNudgeOutcome = { sent: 0, notSent: 0 };
  for (const j of rows) {
    const claimed = await sql`update participants set last_nudged_at = ${at}::timestamptz
      where id = ${j.id} and last_nudged_at is not distinct from ${j.last_nudged_at?.toISOString() ?? null}::timestamptz
      returning id`;
    if (claimed.length === 0) continue;
    const token = await mintLink("participant", j.exchange_id, j.id);
    const status = await sendEmail({
      kind: "nudge",
      to: j.email,
      ...nudgeEmail({
        exchangeName: j.exchange_name,
        name: j.name,
        url: siteUrl(`/p/${token}`),
        drawLabel: "soon",
        startYourOwnUrl: startYourOwnUrl("email"),
      }),
      exchangeId: j.exchange_id,
      participantId: j.id,
    });
    if (status === "capped" || status === "failed") {
      await db().delete(linkTokens).where(eq(linkTokens.tokenHash, hashToken(token)));
      await sql`update participants set last_nudged_at = ${j.last_nudged_at?.toISOString() ?? null}::timestamptz where id = ${j.id}`;
      outcome.notSent += 1;
      if (status === "capped") break;
      continue;
    }
    await db().insert(nudges).values({ exchangeId: j.exchange_id, participantId: j.id, sentAt: new Date(now) });
    outcome.sent += status === "sent" ? 1 : 0;
    outcome.notSent += status === "uncertain" ? 1 : 0;
  }
  return outcome;
}
