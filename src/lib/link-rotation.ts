import type { NeonQueryFunction } from "@neondatabase/serverless";
import { hashToken } from "./tokens";

/**
 * Retires every private link for one person except `keep`. Called only after `keep` has been emailed
 * to the address on the row (or may have been), so a link somebody else saw on screen, say by joining
 * first with that address, stops working, while a failed or capped email never locks the person out.
 */
export async function retireOtherLinks(
  sql: NeonQueryFunction<false, false>,
  participantId: string,
  keep: string,
): Promise<void> {
  await sql`delete from link_tokens
    where kind = 'participant' and participant_id = ${participantId} and token_hash <> ${hashToken(keep)}`;
}
