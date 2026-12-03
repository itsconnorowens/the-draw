import "server-only";
import { eq } from "drizzle-orm";
import { db, sqlClient } from "@/db/client";
import { emailLog, type EmailKind } from "@/db/schema";
import { dailySendCap, emailFrom, sendLimits } from "./email-config";
import { refusalOutcome } from "./email-status";
import { reserveSendSlot } from "./send-slots";

/**
 * At most this many sends in any rolling 24 hours, across the whole app: `DAILY_SEND_CAP`, or 40 while
 * The Draw shares Orchestrator's Resend quota (CLAUDE.md rule 8). Connor chose a send cap as the pilot's
 * abuse guard, 2026-11-29. At 40, a 15-person exchange's busiest possible day fits: the organizer email
 * and 15 joins (16 of its budget of 20) plus 15 reveals from the reserve, 31 sends in all.
 */
export const DAILY_SEND_CAP = dailySendCap();

/** How the cap is shared out: reserved reveal slots and a per-exchange budget (src/lib/email-config.ts). */
const SEND_LIMITS = sendLimits(DAILY_SEND_CAP);

/** `EMAIL_FROM`, or the pilot's draw.con.codes sender (src/lib/email-config.ts). */
const FROM = emailFrom();

export interface OutgoingEmail {
  readonly kind: EmailKind;
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly exchangeId: string | null;
  readonly participantId: string | null;
}

/** `failed`: Resend refused it, so it didn't go. `uncertain`: no answer, so it may have gone. */
export type Outcome = "sent" | "failed" | "capped" | "uncertain";

/**
 * Settles the reserved log row with what happened. Never throws: once Resend has been called, the caller
 * must learn the real outcome even if the log write fails (the row then stays `pending`, which keeps its
 * place under the cap and errs on the side of sending less).
 */
async function settle(
  id: number,
  status: Outcome,
  extra: { resendId?: string; error?: string } = {},
): Promise<Outcome> {
  try {
    await db().update(emailLog).set({ status, ...extra }).where(eq(emailLog.id, id));
  } catch {
    // Keep the outcome; see above.
  }
  return status;
}

/** Sends one email through Resend's API, once: no retries. Every attempt is logged. */
export async function sendEmail(email: OutgoingEmail): Promise<Outcome> {
  const slot = await reserveSendSlot(sqlClient(), email, SEND_LIMITS);
  if (slot === null) {
    await db()
      .insert(emailLog)
      .values({ kind: email.kind, status: "capped", exchangeId: email.exchangeId, participantId: email.participantId });
    return "capped";
  }
  const log = (status: Outcome, extra?: { resendId?: string; error?: string }) => settle(slot, status, extra);

  const key = process.env.RESEND_API_KEY;
  if (!key) return log("failed", { error: "RESEND_API_KEY is not set" });

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [email.to], subject: email.subject, html: email.html, text: email.text }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; name?: string };
    // A 429 is the shared quota or rate limit, not this email: it counts as capped, so loops stop.
    if (!res.ok) return log(refusalOutcome(res.status), { error: `HTTP ${res.status} ${body.name ?? ""}`.trim() });
    return log("sent", { resendId: body.id });
  } catch (error) {
    // A timeout or dropped connection: Resend may have delivered it, so it keeps its place under the cap.
    return log("uncertain", { error: error instanceof Error ? error.name : "unknown" });
  }
}
