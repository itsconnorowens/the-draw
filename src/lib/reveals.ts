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
import { siteUrl } from "./site";
import { formatInstant } from "./time";
import { hashToken } from "./tokens";

/**
 * Emails "Your draw is ready" to everyone who hasn't had it, one at a time, each claimed first so a
 * double tap can't send twice. Stops at the daily cap; what didn't go can be tried again later.
 */
export async function sendReveals(settings: ExchangeSettings, drawnAt: number): Promise<{ sent: number; notSent: number }> {
  const sql = sqlClient();
  const withReminder = revealCarriesReminder({ drawnAt, partyAt: settings.partyAt });
  let sent = 0;
  let notSent = 0;
  let capped = false;
  for (const person of await unsentReveals(sql, settings.id)) {
    if (capped) {
      notSent += 1;
      continue;
    }
    if (!(await claimSend(sql, person.id, "reveal"))) continue;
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
      }),
      exchangeId: settings.id,
      participantId: person.id,
    });
    if (status === "capped" || status === "failed") {
      await releaseSend(sql, person.id, "reveal");
      await db().delete(linkTokens).where(eq(linkTokens.tokenHash, hashToken(token)));
      notSent += 1;
      capped = status === "capped";
      continue;
    }
    // Sent, or uncertain (it may have gone): either way it isn't sent again.
    sent += 1;
    if (withReminder) await claimSend(sql, person.id, "reminder");
  }
  return { sent, notSent };
}
