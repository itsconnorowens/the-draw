import type { Answers } from "./contract";

// SPEC.md rules 11-12. Implemented by the core implementer (SPEC.md, "Who builds what").

export function isComplete(answers: Answers | null): boolean {
  void answers;
  throw new Error("not implemented: isComplete (SPEC.md rule 11)");
}

export function recordCompletion(input: {
  previous: number | null;
  answers: Answers | null;
  now: number;
}): number | null {
  void input;
  throw new Error("not implemented: recordCompletion (SPEC.md rule 12)");
}
