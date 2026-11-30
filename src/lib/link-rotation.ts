import type { NeonQueryFunction } from "@neondatabase/serverless";
import { hashToken, newToken } from "./tokens";

/**
 * Gives one person a new private link and retires every older one, in one transaction. Used when
 * someone asks for their link again: the new link goes to the address on the row, so a link that
 * somebody else saw on screen (say, by joining first with that address) stops working.
 */
export async function replaceParticipantLinks(
  sql: NeonQueryFunction<false, false>,
  exchangeId: string,
  participantId: string,
): Promise<string> {
  const token = newToken();
  await sql.transaction((tx) => [
    tx`delete from link_tokens where kind = 'participant' and participant_id = ${participantId}`,
    tx`insert into link_tokens (token_hash, kind, exchange_id, participant_id)
      values (${hashToken(token)}, 'participant', ${exchangeId}, ${participantId})`,
  ]);
  return token;
}
