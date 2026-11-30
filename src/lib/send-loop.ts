/** What one send came to (`src/lib/email.ts`). */
type Outcome = "sent" | "failed" | "capped" | "uncertain";
type What = "reveal" | "reminder";

export interface SendDeps {
  /** Claims this person's email; false when it's already claimed or sent. */
  claim(participantId: string, what: What): Promise<boolean>;
  /** Gives a claim back, so the email can be tried again later. */
  release(participantId: string, what: What): Promise<void>;
  /** Mints the person's link and sends the email once. */
  send(person: { id: string; name: string; email: string }): Promise<Outcome>;
}

/**
 * Sends one email to each person, once: each is claimed before sending, so a double tap or an overlapping
 * run can't send twice, and a refused send gives its claim back so it can be tried again. Stops at the
 * daily cap. `alsoClaim`: the email also does the reminder's job (the reveal email when the reminder is
 * due at the draw), so the reminder is claimed with it and released with it, and never goes separately.
 */
export async function sendToEach(
  people: readonly { id: string; name: string; email: string }[],
  what: What,
  deps: SendDeps,
  options: { alsoClaim?: What } = {},
): Promise<{ sent: number; notSent: number; capped: boolean }> {
  const result = { sent: 0, notSent: 0, capped: false };
  for (const person of people) {
    if (result.capped) {
      result.notSent += 1;
      continue;
    }
    if (!(await deps.claim(person.id, what))) continue;
    const alsoClaimed = options.alsoClaim ? await deps.claim(person.id, options.alsoClaim) : false;
    let status: Outcome;
    try {
      status = await deps.send(person);
    } catch {
      // A database hiccup before Resend was called (`sendEmail` itself never throws once it has called
      // Resend): nothing went, so give the claim back rather than drop the person silently.
      status = "failed";
    }
    if (status === "capped" || status === "failed") {
      await deps.release(person.id, what);
      if (options.alsoClaim && alsoClaimed) await deps.release(person.id, options.alsoClaim);
      result.notSent += 1;
      result.capped = status === "capped";
      continue;
    }
    result.sent += 1;
  }
  return result;
}
