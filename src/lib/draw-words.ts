import { draw } from "../core";
import type { DrawFailure, DrawMode, Exchange } from "../core/contract";

const OUT_OF_DATE = "Something changed on this page. Reload it and try again.";

/** The core's reason a draw can't happen, in words the organizer can act on. */
export function drawProblem(failure: DrawFailure, names: Readonly<Record<string, string>>): string {
  switch (failure.kind) {
    case "too-few-participants":
      return `You need at least ${failure.minimum} people to draw names. ${failure.actual} ${failure.actual === 1 ? "has" : "have"} joined so far.`;
    case "no-possible-recipient": {
      const name = names[failure.participant] ?? "Someone";
      return `${name} can't draw anyone: they're marked as unable to draw everyone else. Remove one of ${name}'s pairs.`;
    }
    case "mutual-pairs-impossible":
      return "Pairs can't work with these rules, but a one-way draw can.";
    case "impossible":
      return "No draw works with these rules. Remove a pair and it may.";
    case "duplicate-participant":
    case "unknown-participant":
      return OUT_OF_DATE;
  }
}

/** A fixed seed: feasibility doesn't depend on the seed (SPEC.md rule 30), only the draw itself does. */
const CHECK_SEED = "feasibility";

/** For each mode, null when a draw works with the current people and pairs, else why not. */
export function feasibility(exchange: Exchange): Record<DrawMode, string | null> {
  const names = Object.fromEntries(exchange.participants.map((p) => [p.id, p.name]));
  const check = (mode: DrawMode) => {
    const result = draw({
      participants: exchange.participants.map((p) => p.id),
      exclusions: exchange.exclusions,
      mode,
      seed: CHECK_SEED,
    });
    return result.ok ? null : drawProblem(result.failure, names);
  };
  return { "one-way": check("one-way"), "mutual-pairs": check("mutual-pairs") };
}
