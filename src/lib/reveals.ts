import "server-only";
import { eq } from "drizzle-orm";
import { db, sqlClient } from "@/db/client";
import { linkTokens } from "@/db/schema";
import { revealEmail } from "@/emails/templates";
import { claimSend, releaseSend, unsentReveals } from "./drawing";
import { sendEmail } from "./email";
import { mintLink, type ExchangeSettings } from "./exchange";
import { budgetLabel } from "./labels";
import { revealCarriesReminder } from "./reminders";
import { sendToEach } from "./send-loop";
import { siteUrl } from "./site";
import { startYourOwnUrl } from "./start-your-own";
import { formatInstant } from "./time";
import { hashToken } from "./tokens";

/**
 * Emails "Your draw is ready" to everyone who hasn't had it, one at a time, each claimed first so a
 * double tap can't send twice. Stops at the daily cap; what didn't go can be tried again later. When the
 * reminder is due at the draw, this email carries it, so the reminder is claimed with it.
 */
export async function sendReveals(settings: ExchangeSettings, drawnAt: number): Promise<{ sent: number; notSent: number }> {
  const sql = sqlClient();
  const withReminder = revealCarriesReminder({ drawnAt, partyAt: settings.partyAt });
  const people = await unsentReveals(sql, settings.id);
  const deps = {
    claim: (id: string, what: "reveal" | "reminder") => claimSend(sql, id, what),
    release: (id: string, what: "reveal" | "reminder") => releaseSend(sql, id, what),
    send: (person: { id: string; name: string; email: string }) => sendReveal(settings, person, withReminder),
  };
  const { sent, notSent } = await sendToEach(people, "reveal", deps, withReminder ? { alsoClaim: "reminder" } : {});
  return { sent, notSent };
}

/** Mints the person's link and sends their "Your draw is ready" email; drops the link if it didn't go. */
async function sendReveal(settings: ExchangeSettings, person: { id: string; name: string; email: string }, withReminder: boolean) {
  const token = await mintLink("participant", settings.id, person.id);
  const status = await sendEmail({
      kind: "reveal",
      to: person.email,
      ...revealEmail({
        exchangeName: settings.name,
        name: person.name,
        url: siteUrl(`/p/${token}`),
        budgetLabel: budgetLabel(settings.budget),
        partyLabel: `on ${formatInstant(settings.partyAt, settings.timeZone, "long")}`,
        receiptAsk: settings.receiptAsk,
        withReminder,
        startYourOwnUrl: startYourOwnUrl("email"),
      }),
      exchangeId: settings.id,
      participantId: person.id,
    });
  if (status === "capped" || status === "failed") {
    await db().delete(linkTokens).where(eq(linkTokens.tokenHash, hashToken(token)));
  }
  return status;
}
