/**
 * The sender and the daily send cap, from the environment, so the domain and email move
 * (docs/runbooks/domain-and-email-move.md) changes Vercel env vars, not code. The defaults are the pilot's:
 * draw.con.codes through Orchestrator's Resend team, whose free quota (100 a day) is shared with
 * Orchestrator's client email (CLAUDE.md rule 8), so The Draw keeps to 40 of it.
 */

export const DEFAULT_FROM = "The Draw <hello@draw.con.codes>";

/** Connor chose a send cap as the pilot's abuse guard, 2026-11-29. How it is shared out: `sendLimits` below. */
export const DEFAULT_DAILY_SEND_CAP = 40;

/** No setting can raise the cap past this, whatever is typed. */
export const MAX_DAILY_SEND_CAP = 1000;

type Env = Record<string, string | undefined>;

/** `EMAIL_FROM`, such as "The Draw <hello@example.com>". Blank means the default. */
export function emailFrom(env: Env = process.env): string {
  const value = env.EMAIL_FROM?.trim();
  return value ? value : DEFAULT_FROM;
}

/**
 * `DAILY_SEND_CAP`: at most this many sends in any rolling 24 hours, across the whole app. Anything that
 * isn't a whole number from 1 to 1000 falls back to the default, so a typo can only ever send less.
 */
export function dailySendCap(env: Env = process.env): number {
  const raw = env.DAILY_SEND_CAP?.trim() ?? "";
  if (!/^\d+$/.test(raw)) return DEFAULT_DAILY_SEND_CAP;
  const cap = Number(raw);
  return cap >= 1 && cap <= MAX_DAILY_SEND_CAP ? cap : DEFAULT_DAILY_SEND_CAP;
}

/**
 * How the one shared cap is divided (Connor chose reserved reveal slots and a per-exchange budget,
 * 2026-12-03):
 * - `revealReserve`: slots only reveal emails may use, so other kinds of email can't take the draw-day
 *   room. 15 of 40 holds a 15-person draw's reveals; 34 of 90 after the email move.
 * - `exchangeBudget`: the most one exchange may send in 24 hours of organizer links, joins, link-agains
 *   and nudges. Half the cap: 20 of 40, 45 of 90. Reveals and reminders don't count against it.
 * Every cap keeps at least one slot outside the reserve, and a budget of at least one.
 *
 * This stops one busy exchange crowding out the others. It doesn't stop a deliberate stranger: a join is
 * kept even when its email is refused, so a fake exchange can grow to 50 people, and its draw's reveals
 * may use the whole cap, reserve included. A second fake exchange beats any per-exchange limit, so only a
 * per-IP limit or a bot check (BotID) closes that, and Connor deferred both until outside usage shows up
 * (2026-12-03). The cap itself always holds, so The Draw never sends past its share of the Resend quota.
 */
export interface SendLimits {
  readonly cap: number;
  readonly revealReserve: number;
  readonly exchangeBudget: number;
}

export function sendLimits(cap: number): SendLimits {
  return {
    cap,
    revealReserve: Math.min(Math.ceil((cap * 3) / 8), cap - 1),
    exchangeBudget: Math.max(1, Math.floor(cap / 2)),
  };
}
