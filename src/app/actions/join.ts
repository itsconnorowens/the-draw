"use server";

import { and, eq, isNull, lt, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { canJoin } from "@/core";
import { db, sqlClient } from "@/db/client";
import { linkTokens, participants } from "@/db/schema";
import { joinEmail } from "@/emails/templates";
import { sendEmail } from "@/lib/email";
import { loadExchangeByJoinCode, mintLink, type Loaded } from "@/lib/exchange";
import { retireOtherLinks } from "@/lib/link-rotation";
import { siteUrl } from "@/lib/site";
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

export async function join(code: string, _prev: JoinState, formData: FormData): Promise<JoinState> {
  const values = { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? "") };
  const name = cleanName(values.name);
  const email = normalizeEmail(values.email);
  if (!name || !email) {
    return {
      values,
      errors: {
        name: name ? undefined : "Add your name.",
        email: email ? undefined : "That doesn't look like an email address.",
      },
    };
  }

  const loaded = await loadExchangeByJoinCode(code);
  if (!loaded) return { message: "This join link doesn't work. Check it with the organizer.", tone: "warn" };
  if (!canJoin(loaded.exchange)) return { message: "Names have been drawn, so joining is closed.", tone: "warn" };

  const exchangeId = loaded.settings.id;
  if (loaded.exchange.participants.length >= PEOPLE_CAP) {
    const already = loaded.exchange.participants.some((p) => p.email === email);
    if (!already) return { message: "This exchange is full. Ask the organizer.", tone: "warn", values };
  }

  const id = newId();
  const inserted = await db()
    .insert(participants)
    .values({ id, exchangeId, name, email })
    .onConflictDoNothing({ target: [participants.exchangeId, participants.email] })
    .returning({ id: participants.id });
  if (inserted.length === 0) return { ...(await linkAgain(loaded, email)), values };

  const token = await mintLink("participant", exchangeId, id);
  const status = await sendEmail({
    kind: "join",
    to: email,
    ...joinEmail({ exchangeName: loaded.settings.name, name, url: siteUrl(`/p/${token}`), drawLabel: drawLabel(loaded), again: false }),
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
  const status = await sendEmail({
    kind: "link-again",
    to: email,
    ...joinEmail({ exchangeName: loaded.settings.name, name: person.name, url: siteUrl(`/p/${token}`), drawLabel: drawLabel(loaded), again: true }),
    exchangeId: loaded.settings.id,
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
