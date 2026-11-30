import "server-only";
import { eq } from "drizzle-orm";
import { db, sqlClient } from "@/db/client";
import { linkTokens } from "@/db/schema";
import { reminderEmail } from "@/emails/templates";
import { claimSend, releaseSend } from "./drawing";
import { sendEmail } from "./email";
import { loadExchange, mintLink, type Loaded } from "./exchange";
import { budgetLabel } from "./labels";
import { dueReminders } from "./reminders";
import { siteUrl } from "./site";
import { formatInstant } from "./time";
import { hashToken } from "./tokens";

export type ReminderOutcome = { sent: number; notSent: number; capped: boolean };

/** Sends the reminder to these people in one exchange, each claimed first so nobody gets two. */
export async function sendReminders(loaded: Loaded, participantIds: readonly string[]): Promise<ReminderOutcome> {
  const sql = sqlClient();
  const { settings } = loaded;
  const outcome: ReminderOutcome = { sent: 0, notSent: 0, capped: false };
  for (const id of participantIds) {
    const person = loaded.exchange.participants.find((p) => p.id === id);
    if (!person) continue;
    if (outcome.capped) {
      outcome.notSent += 1;
      continue;
    }
    if (!(await claimSend(sql, id, "reminder"))) continue;
    const token = await mintLink("participant", settings.id, id);
    const status = await sendEmail({
      kind: "reminder",
      to: person.email,
      ...reminderEmail({
        exchangeName: settings.name,
        name: person.name,
        url: siteUrl(`/p/${token}`),
        budgetLabel: budgetLabel(settings.budget),
        partyLabel: `on ${formatInstant(settings.partyAt, settings.timeZone, "long")}`,
        receiptAsk: settings.receiptAsk,
      }),
      exchangeId: settings.id,
      participantId: id,
    });
    if (status === "capped" || status === "failed") {
      await releaseSend(sql, id, "reminder");
      await db().delete(linkTokens).where(eq(linkTokens.tokenHash, hashToken(token)));
      outcome.notSent += 1;
      outcome.capped = status === "capped";
      continue;
    }
    outcome.sent += 1;
  }
  return outcome;
}

/** The hourly run: every giver whose reminder is due, exchange by exchange, stopping at the daily cap. */
export async function sendDueReminders(now: number): Promise<ReminderOutcome> {
  const total: ReminderOutcome = { sent: 0, notSent: 0, capped: false };
  const due = await dueReminders(sqlClient(), now);
  const byExchange = new Map<string, string[]>();
  for (const d of due) byExchange.set(d.exchangeId, [...(byExchange.get(d.exchangeId) ?? []), d.participantId]);
  for (const [exchangeId, ids] of byExchange) {
    if (total.capped) {
      total.notSent += ids.length;
      continue;
    }
    const loaded = await loadExchange(exchangeId);
    if (!loaded) continue;
    const outcome = await sendReminders(loaded, ids);
    total.sent += outcome.sent;
    total.notSent += outcome.notSent;
    total.capped = outcome.capped;
  }
  return total;
}
