import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { emailLog, type EmailKind, type EmailStatus } from "@/db/schema";

const FROM = "The Draw <hello@draw.con.codes>";

/**
 * At most this many sends in any rolling 24 hours, across the whole app. The Resend team's free quota
 * (100 a day) is shared with Orchestrator's client email (CLAUDE.md rule 8); Connor chose a send cap
 * as the pilot's abuse guard, 2026-11-29. A 20-person exchange's peak day is about 40.
 */
export const DAILY_SEND_CAP = 40;

export interface OutgoingEmail {
  readonly kind: EmailKind;
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly exchangeId: string | null;
  readonly participantId: string | null;
}

async function log(
  email: OutgoingEmail,
  status: EmailStatus,
  extra: { resendId?: string; error?: string } = {},
): Promise<EmailStatus> {
  await db()
    .insert(emailLog)
    .values({ kind: email.kind, status, exchangeId: email.exchangeId, participantId: email.participantId, ...extra });
  return status;
}

/** Sends one email through Resend's API, once: no retries. Every attempt is logged. */
export async function sendEmail(email: OutgoingEmail): Promise<EmailStatus> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ sent }] = await db()
    .select({ sent: sql<number>`count(*)::int` })
    .from(emailLog)
    .where(and(eq(emailLog.status, "sent"), gte(emailLog.createdAt, since)));
  if (sent >= DAILY_SEND_CAP) return log(email, "capped");

  const key = process.env.RESEND_API_KEY;
  if (!key) return log(email, "failed", { error: "RESEND_API_KEY is not set" });

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [email.to], subject: email.subject, html: email.html, text: email.text }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; name?: string };
    if (!res.ok) return log(email, "failed", { error: `HTTP ${res.status} ${body.name ?? ""}`.trim() });
    return log(email, "sent", { resendId: body.id });
  } catch (error) {
    return log(email, "failed", { error: error instanceof Error ? error.name : "unknown" });
  }
}
