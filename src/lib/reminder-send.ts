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
import { sendToEach } from "./send-loop";
import { siteUrl } from "./site";
import { startYourOwnUrl } from "./start-your-own";
import { formatInstant } from "./time";
import { hashToken } from "./tokens";

export type ReminderOutcome = { sent: number; notSent: number; capped: boolean };

/** Sends the reminder to these people in one exchange, each claimed first so nobody gets two. */
export async function sendReminders(loaded: Loaded, participantIds: readonly string[]): Promise<ReminderOutcome> {
  const sql = sqlClient();
  const people = participantIds.flatMap((id) => loaded.exchange.participants.filter((p) => p.id === id));
  return sendToEach(people, "reminder", {
    claim: (id, what) => claimSend(sql, id, what),
    release: (id, what) => releaseSend(sql, id, what),
    send: (person) => sendReminder(loaded, person),
  });
}

/** Mints the person's link and sends their reminder; drops the link if it didn't go. */
async function sendReminder(loaded: Loaded, person: { id: string; name: string; email: string }) {
  const { settings } = loaded;
  const id = person.id;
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
        startYourOwnUrl: startYourOwnUrl("email"),
      }),
      exchangeId: settings.id,
      participantId: id,
    });
  if (status === "capped" || status === "failed") {
    await db().delete(linkTokens).where(eq(linkTokens.tokenHash, hashToken(token)));
  }
  return status;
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
