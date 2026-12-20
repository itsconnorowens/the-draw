import { createHash } from "node:crypto";

/**
 * The exchange's analytics key: an opaque label that ties one exchange's funnel events together in
 * PostHog (`exchange_created`, `participant_joined`, `answers_saved` and the rest), 2026-12-20.
 *
 * It is a salted sha256 of the exchange's row id, cut to 12 hex characters. Not secret, and not a
 * credential: it can't be turned back into the row id, and it shares nothing with the private link
 * tokens or the join code, so it opens no page. Nothing new reaches Google's tag: the key rides only on
 * PostHog events (src/app/analytics.tsx), and Google's tag never loads on the pages that carry it.
 */
export function exchangeKey(exchangeId: string): string {
  return `x${createHash("sha256").update(`the-draw:exchange-key:v1:${exchangeId}`).digest("hex").slice(0, 12)}`;
}
