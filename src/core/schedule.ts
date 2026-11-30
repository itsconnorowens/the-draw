import type { Exchange, ScheduleInput, ScheduleProblem } from "./contract";

// SPEC.md rules 4-10. Time is milliseconds since the epoch; the core never reads a clock.

const DAY = 86_400_000;

export function validateSchedule(input: ScheduleInput): ScheduleProblem[] {
  const problems: ScheduleProblem[] = [];
  if (input.partyAt <= input.now) {
    problems.push("party-in-past");
  }
  if (input.drawAt < input.now) {
    problems.push("draw-in-past");
  }
  if (input.drawAt >= input.partyAt) {
    problems.push("draw-not-before-party");
  }
  return problems;
}

export function canDraw(input: { now: number; partyAt: number; drawn: boolean }): boolean {
  return !input.drawn && input.now < input.partyAt;
}

/** Joining closes when a draw has been recorded, not when the clock reaches drawAt. */
export function canJoin(exchange: Exchange): boolean {
  return exchange.assignment === null;
}

export function canRedraw(exchange: Exchange): boolean {
  if (exchange.assignment === null) {
    return false;
  }
  for (const opened of Object.values(exchange.revealOpened)) {
    if (opened) {
      return false;
    }
  }
  return true;
}

export function canNudge(input: { lastNudgedAt: number | null; now: number }): boolean {
  return input.lastNudgedAt === null || input.now - input.lastNudgedAt >= DAY;
}

/** The later of seven days before the party and the moment the draw happened. */
export function reminderAt(input: { drawnAt: number; partyAt: number }): number {
  return Math.max(input.partyAt - 7 * DAY, input.drawnAt);
}

export function keepCheckSendAt(partyAt: number): number {
  return partyAt + DAY;
}

export function keepCheckCloseAt(partyAt: number): number {
  return partyAt + 6 * DAY;
}
