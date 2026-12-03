"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { organizerView } from "@/core";
import { db } from "@/db/client";
import { nudges, participants } from "@/db/schema";
import { nudgeEmail } from "@/emails/templates";
import { sendEmail } from "@/lib/email";
import { loadExchange, mintLink, resolveLink } from "@/lib/exchange";
import { siteUrl } from "@/lib/site";
import { startYourOwnUrl } from "@/lib/start-your-own";
import { formatInstant } from "@/lib/time";

export type NudgeState = { ok: boolean; message: string } | null;

/**
 * Emails one waiting person a reminder, in the product's voice. One per person per day (SPEC.md rule 8),
 * every nudge logged. The organizer link authorizes it.
 */
export async function nudge(organizerToken: string, participantId: string): Promise<NudgeState> {
  const link = await resolveLink(organizerToken);
  if (!link || link.kind !== "organizer") return { ok: false, message: "This link doesn't work anymore." };
  const loaded = await loadExchange(link.exchangeId);
  if (!loaded) return { ok: false, message: "This exchange no longer exists." };
  const now = Date.now();
  const view = organizerView(loaded.exchange, now);
  const person = view.people.find((p) => p.id === participantId);
  if (!person) return { ok: false, message: "That person isn't in this exchange." };
  if (view.drawn) return { ok: false, message: "Names have been drawn." };
  if (person.answered) return { ok: false, message: "They've answered already." };
  if (!person.canNudge) return { ok: false, message: "Nudged in the last day already." };

  // Claim today's nudge before sending, so a double tap can't send twice.
  const previous = person.lastNudgedAt === null ? null : new Date(person.lastNudgedAt);
  const claimed = await db()
    .update(participants)
    .set({ lastNudgedAt: new Date(now) })
    .where(
      and(
        eq(participants.id, participantId),
        eq(participants.exchangeId, link.exchangeId),
        previous === null ? isNull(participants.lastNudgedAt) : eq(participants.lastNudgedAt, previous),
      ),
    )
    .returning({ id: participants.id });
  if (claimed.length === 0) return { ok: false, message: "Nudged in the last day already." };

  const token = await mintLink("participant", link.exchangeId, participantId);
  const status = await sendEmail({
    kind: "nudge",
    to: person.email,
    ...nudgeEmail({
      exchangeName: loaded.settings.name,
      name: person.name,
      url: siteUrl(`/p/${token}`),
      drawLabel: `on ${formatInstant(loaded.settings.drawAt, loaded.settings.timeZone, "long")}`,
      startYourOwnUrl: startYourOwnUrl("email"),
    }),
    exchangeId: link.exchangeId,
    participantId,
  });
  if (status === "capped" || status === "failed") {
    await db().update(participants).set({ lastNudgedAt: previous }).where(eq(participants.id, participantId));
    return {
      ok: false,
      message: status === "capped" ? "Today's email limit is reached. Try tomorrow." : "The email didn't go. Try again later.",
    };
  }
  // Sent, or uncertain (it may have gone): either way the day's nudge is used, so nothing re-sends it.
  await db().insert(nudges).values({ exchangeId: link.exchangeId, participantId, sentAt: new Date(now) });
  refresh();
  return { ok: true, message: "Nudged" };
}
