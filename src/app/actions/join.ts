"use server";

import { and, eq, isNull, lt, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { canJoin } from "@/core";
import { db, sqlClient } from "@/db/client";
import { linkTokens, participants } from "@/db/schema";
import { joinEmail, revealEmail } from "@/emails/templates";
import { sendEmail } from "@/lib/email";
import { loadExchangeByJoinCode, mintLink, type Loaded } from "@/lib/exchange";
import { budgetLabel } from "@/lib/labels";
import { retireOtherLinks } from "@/lib/link-rotation";
import { insertParticipant } from "@/lib/roster";
import { siteUrl } from "@/lib/site";
import { startYourOwnUrl } from "@/lib/start-your-own";
import { formatInstant } from "@/lib/time";
import { hashToken, newId } from "@/lib/tokens";
import { cleanName, normalizeEmail } from "@/lib/validate";

export type JoinState = {
  errors?: { name?: string; email?: string };
  message?: string;
  tone?: "info" | "warn";
  values?: { name: string; email: string };
} | null;

/** The most people one exchange takes (design note: keeps a runaway join form off the email quota). */
const PEOPLE_CAP = 50;
const LINK_AGAIN_GAP = 60 * 60 * 1000;

const CLOSED = "Names have been drawn, so joining is closed. Ask the organizer if you think you should be in.";

export async function join(code: string, _prev: JoinState, formData: FormData): Promise<JoinState> {
  const values = { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? "") };
  const name = cleanName(values.name);
  const email = normalizeEmail(values.email);

  const loaded = await loadExchangeByJoinCode(code);
  if (!loaded) return { message: "This join link doesn't work. Check it with the organizer.", tone: "warn" };
  if (!canJoin(loaded.exchange)) {
    // After the draw the form only asks for an email: "Already in? Email me my link".
    if (!email) return { values, errors: { email: "That doesn't look like an email address." } };
    const inIt = loaded.exchange.participants.some((p) => p.email === email);
    return inIt
      ? { ...(await linkAgain(loaded, email)), values }
      : { message: "That email isn't in this exchange. Ask the organizer if you think it should be.", tone: "warn", values };
  }

  if (!name || !email) {
    return {
      values,
      errors: {
        name: name ? undefined : "Add your name.",
        email: email ? undefined : "That doesn't look like an email address.",
      },
    };
  }

  const exchangeId = loaded.settings.id;
  if (loaded.exchange.participants.length >= PEOPLE_CAP) {
    const already = loaded.exchange.participants.some((p) => p.email === email);
    if (!already) return { message: "This exchange is full. Ask the organizer.", tone: "warn", values };
  }

  const id = newId();
  // Locked against the draw: a joiner is either in the draw or refused, never left without a recipient.
  const inserted = await insertParticipant(sqlClient(), exchangeId, { id, name, email });
  if (inserted === "exists") return { ...(await linkAgain(loaded, email)), values };
  if (inserted === "drawn") return { message: CLOSED, tone: "warn", values };
  if (inserted === "missing") return { message: "This join link doesn't work. Check it with the organizer.", tone: "warn" };

  const token = await mintLink("participant", exchangeId, id);
  const status = await sendEmail({
    kind: "join",
    to: email,
    ...joinEmail({
      exchangeName: loaded.settings.name,
      name,
      url: siteUrl(`/p/${token}`),
      drawLabel: drawLabel(loaded),
      again: false,
      startYourOwnUrl: startYourOwnUrl("email"),
    }),
    exchangeId,
    participantId: id,
  });
  redirect(`/p/${token}?joined=1${status === "sent" ? "" : `&mail=${status}`}`);
}

function drawLabel(loaded: Loaded): string {
  return `on ${formatInstant(loaded.settings.drawAt, loaded.settings.timeZone, "long")}`;
}

/**
 * Someone joining again with an email that's already in: re-send their link by email, at most once an
 * hour, and never show it on screen (anyone could type someone else's address).
 */
async function linkAgain(loaded: Loaded, email: string): Promise<JoinState> {
  const now = new Date();
  const claimed = await db()
    .update(participants)
    .set({ lastLinkSentAt: now })
    .where(
      and(
        eq(participants.exchangeId, loaded.settings.id),
        eq(participants.email, email),
        or(isNull(participants.lastLinkSentAt), lt(participants.lastLinkSentAt, new Date(now.getTime() - LINK_AGAIN_GAP))),
      ),
    )
    .returning({ id: participants.id, name: participants.name });
  if (claimed.length === 0) {
    return {
      message: "You've already joined, and we emailed your link within the last hour. Check your inbox and spam folder.",
    };
  }

  const [person] = claimed;
  const token = await mintLink("participant", loaded.settings.id, person.id);
  const url = siteUrl(`/p/${token}`);
  const { settings } = loaded;
  const content = canJoin(loaded.exchange)
    ? joinEmail({
        exchangeName: settings.name,
        name: person.name,
        url,
        drawLabel: drawLabel(loaded),
        again: true,
        startYourOwnUrl: startYourOwnUrl("email"),
      })
    : revealEmail({
        exchangeName: settings.name,
        name: person.name,
        url,
        budgetLabel: budgetLabel(settings.budget),
        partyLabel: `on ${formatInstant(settings.partyAt, settings.timeZone, "long")}`,
        receiptAsk: settings.receiptAsk,
        withReminder: false,
        again: true,
        startYourOwnUrl: startYourOwnUrl("email"),
      });
  const status = await sendEmail({
    kind: "link-again",
    to: email,
    ...content,
    exchangeId: settings.id,
    participantId: person.id,
  });
  if (status === "capped" || status === "failed") {
    // The email didn't go: drop the new link and keep the old ones, so nobody is locked out.
    await db().delete(linkTokens).where(eq(linkTokens.tokenHash, hashToken(token)));
    await db().update(participants).set({ lastLinkSentAt: null }).where(eq(participants.id, person.id));
    return { message: "You've already joined, but we couldn't email your link just now. Try again later.", tone: "warn" };
  }
  // The new link went to the address on the row (or may have): retire every older one, including any
  // that somebody saw on screen by joining first with this address.
  await retireOtherLinks(sqlClient(), person.id, token);
  if (status === "uncertain") {
    return { message: "You've already joined. We sent your link, but couldn't confirm it went: give it a few minutes." };
  }
  return { message: "You've already joined, so we've emailed your private link again." };
}
