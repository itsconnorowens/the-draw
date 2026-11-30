/**
 * What a refused send counts as. Resend answers 429 when the shared quota or its rate limit is used up:
 * that's like hitting our own daily cap (stop sending, don't hold it against the person), not a
 * refusal of this one email.
 */
export function refusalOutcome(httpStatus: number): "capped" | "failed" {
  return httpStatus === 429 ? "capped" : "failed";
}
