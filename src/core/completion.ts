import type { Answers } from "./contract";

// SPEC.md rules 11-12. Taps, the please-no line, and the one wish do not count as answering.

export function isComplete(answers: Answers | null): boolean {
  if (answers === null) {
    return false;
  }
  return answers.prompts.some((prompt) => prompt.text.trim() !== "");
}

export function recordCompletion(input: {
  previous: number | null;
  answers: Answers | null;
  now: number;
}): number | null {
  if (input.previous !== null) {
    return input.previous;
  }
  if (isComplete(input.answers)) {
    return input.now;
  }
  return null;
}
