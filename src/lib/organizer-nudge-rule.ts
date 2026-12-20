import type { JoinedSoFar } from "../../content/organizer-nudge";

/**
 * N: hours after an exchange is made before its organizer gets the one reminder, if the group hasn't
 * joined (PROPOSED, 2026-12-20; see `content/organizer-nudge.ts`). Six hours: the same day, while the
 * organizer still means to send the link, but long enough that someone halfway through sharing isn't
 * nagged. The hourly schedule sends it within the hour after.
 */
export const ORGANIZER_NUDGE_AFTER_HOURS = 6;

/** At most this many organizer reminders per hourly run, so the first run after deploy is no bulk send. */
export const ORGANIZER_NUDGES_PER_RUN = 5;

const HOUR = 3_600_000;

/** "0 or 1 participants": nobody, only the organizer's own row, or one other person. */
export function joinedSoFar(input: { participantIds: readonly string[]; organizerParticipantId: string | null }): JoinedSoFar | null {
  const { participantIds, organizerParticipantId } = input;
  if (participantIds.length === 0) return "nobody";
  if (participantIds.length > 1) return null;
  return participantIds[0] === organizerParticipantId ? "just-you" : "one";
}

/**
 * Whether an exchange's organizer is due their one reminder at `now`: made N hours ago or more, names not
 * drawn and the draw still ahead (so the link still works), and 0 or 1 people in. Whether it was already
 * sent is the database's to say (the `organizer_nudges` row).
 */
export function organizerNudgeDue(
  input: { createdAt: number; drawAt: number; drawnAt: number | null; participantIds: readonly string[]; organizerParticipantId: string | null },
  now: number,
): JoinedSoFar | null {
  if (input.drawnAt !== null || input.drawAt <= now) return null;
  if (now - input.createdAt < ORGANIZER_NUDGE_AFTER_HOURS * HOUR) return null;
  return joinedSoFar(input);
}
