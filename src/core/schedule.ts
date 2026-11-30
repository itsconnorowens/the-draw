import type { Exchange, ScheduleInput, ScheduleProblem } from "./contract";

// SPEC.md rules 4-10. Implemented by the core implementer (SPEC.md, "Who builds what").

export function validateSchedule(input: ScheduleInput): ScheduleProblem[] {
  void input;
  throw new Error("not implemented: validateSchedule (SPEC.md rule 4)");
}

export function canDraw(input: { now: number; partyAt: number; drawn: boolean }): boolean {
  void input;
  throw new Error("not implemented: canDraw (SPEC.md rule 5)");
}

export function canJoin(exchange: Exchange): boolean {
  void exchange;
  throw new Error("not implemented: canJoin (SPEC.md rule 6)");
}

export function canRedraw(exchange: Exchange): boolean {
  void exchange;
  throw new Error("not implemented: canRedraw (SPEC.md rule 7)");
}

export function canNudge(input: { lastNudgedAt: number | null; now: number }): boolean {
  void input;
  throw new Error("not implemented: canNudge (SPEC.md rule 8)");
}

export function reminderAt(input: { drawnAt: number; partyAt: number }): number {
  void input;
  throw new Error("not implemented: reminderAt (SPEC.md rule 9)");
}

export function keepCheckSendAt(partyAt: number): number {
  void partyAt;
  throw new Error("not implemented: keepCheckSendAt (SPEC.md rule 10)");
}

export function keepCheckCloseAt(partyAt: number): number {
  void partyAt;
  throw new Error("not implemented: keepCheckCloseAt (SPEC.md rule 10)");
}
