import type { StepStatus } from "../../content/organizer-update";

/**
 * N: hours after an exchange is made before its organizer gets the one update, if the group hasn't
 * joined (PROPOSED, 2026-12-20). Six hours: the same day, while the organizer still means to send the
 * link, but long enough that someone halfway through sharing isn't nagged. The hourly schedule sends it
 * within the hour after.
 */
export const ORGANIZER_NUDGE_AFTER_HOURS = 6;

/** At most this many organizer updates per hourly run, so an ordinary run is no bulk send. */
export const ORGANIZER_NUDGES_PER_RUN = 5;

/**
 * The one-off send to every organizer of an open exchange (Connor, 2026-12-20: "let's be able to send
 * all of these out to all recipients this morning"). Until this moment the hourly run sends the update to
 * each such organizer whatever the exchange's age or size, up to `HAIL_MARY_PER_RUN` a run, and the
 * reminder to people who joined and haven't answered. After it, only the ordinary rule above applies.
 * Each address still gets at most one: the claim tables say who already has.
 */
export const HAIL_MARY_UNTIL = Date.UTC(2026, 11, 21, 6); // 2026-12-20 22:00 PST

export const HAIL_MARY_PER_RUN = 40;

const HOUR = 3_600_000;

/** People in an exchange you need before names can be drawn. */
const MIN_TO_DRAW = 3;

export type StepKey = "invite" | "answer" | "draw";

export interface Step {
  readonly key: StepKey;
  readonly status: StepStatus;
}

export interface ExchangeState {
  /** Participants besides the organizer. */
  readonly othersJoined: number;
  /** Whether the organizer is taking part (has a participant row). */
  readonly organizerTakesPart: boolean;
  /** Whether the organizer, taking part, has answered. False when they aren't taking part. */
  readonly organizerAnswered: boolean;
}

/**
 * The organizer update's three steps and which one is next. Inviting comes first until there are enough
 * people to draw; then the organizer's own answers, if they take part and haven't answered; then drawing.
 * Only one step is ever `next`: it gets the email's one dark button.
 */
export function updatePlan(state: ExchangeState): { next: StepKey; steps: Step[] } {
  const people = state.othersJoined + (state.organizerTakesPart ? 1 : 0);
  const inviteNext = people < MIN_TO_DRAW;
  const answerNeeded = state.organizerTakesPart && !state.organizerAnswered;
  const next: StepKey = inviteNext ? "invite" : answerNeeded ? "answer" : "draw";
  const steps: Step[] = [{ key: "invite", status: next === "invite" ? "next" : state.othersJoined > 0 ? "started" : "todo" }];
  if (state.organizerTakesPart) {
    steps.push({ key: "answer", status: !answerNeeded ? "done" : next === "answer" ? "next" : "todo" });
  }
  steps.push({ key: "draw", status: next === "draw" ? "next" : "later" });
  return { next, steps };
}

/**
 * Whether an exchange's organizer is due the ordinary update at `now`: made N hours ago or more, names
 * not drawn and the exchange still ahead (joining stays open until the organizer draws, whatever the
 * planned draw date), and at most one person in. Whether this address already had one is the
 * database's to say (the `organizer_nudges` rows).
 */
export function organizerNudgeDue(
  input: { createdAt: number; partyAt: number; drawnAt: number | null; participants: number },
  now: number,
): boolean {
  if (input.drawnAt !== null || input.partyAt <= now) return false;
  if (now - input.createdAt < ORGANIZER_NUDGE_AFTER_HOURS * HOUR) return false;
  return input.participants <= 1;
}

/** Whether `now` is inside the one-off send. */
export function hailMaryOn(now: number): boolean {
  return now < HAIL_MARY_UNTIL;
}
