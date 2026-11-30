/**
 * Brute-force reference for the draw. FROZEN: see SPEC.md.
 * Deliberately small enough to read in one sitting: enumerate every assignment, keep the valid ones.
 */
import type { Assignment, DrawFailure, DrawInput, ParticipantId } from "../contract";

const SEP = "\u0000";

export function excludedSet(input: DrawInput): Set<string> {
  const set = new Set<string>();
  for (const { a, b } of input.exclusions) {
    if (a === b) continue;
    set.add(a + SEP + b);
    set.add(b + SEP + a);
  }
  return set;
}

function allowed(excluded: Set<string>, giver: ParticipantId, recipient: ParticipantId): boolean {
  return giver !== recipient && !excluded.has(giver + SEP + recipient);
}

/** Sorted lengths of the cycles of an assignment (A gives to B, B to C, C to A is one 3-cycle). */
export function cycleLengths(assignment: Assignment): number[] {
  const seen = new Set<string>();
  const lengths: number[] = [];
  for (const start of Object.keys(assignment)) {
    if (seen.has(start)) continue;
    let length = 0;
    let current = start;
    while (!seen.has(current)) {
      seen.add(current);
      current = assignment[current];
      length += 1;
    }
    lengths.push(length);
  }
  return lengths.sort((x, y) => x - y);
}

/** Mutual pairs: every cycle is a pair, except exactly one trio when the count is odd. */
export function hasMutualShape(count: number, lengths: number[]): boolean {
  const trios = lengths.filter((l) => l === 3).length;
  const pairs = lengths.filter((l) => l === 2).length;
  if (trios + pairs !== lengths.length) return false;
  return count % 2 === 0 ? trios === 0 : trios === 1;
}

export function isValidAssignment(input: DrawInput, assignment: Assignment): boolean {
  const people = input.participants;
  const set = new Set(people);
  const givers = Object.keys(assignment);
  if (givers.length !== people.length || !givers.every((g) => set.has(g))) return false;
  const recipients = new Set(Object.values(assignment));
  if (recipients.size !== people.length || ![...recipients].every((r) => set.has(r))) return false;
  const excluded = excludedSet(input);
  if (!people.every((g) => allowed(excluded, g, assignment[g]))) return false;
  if (input.mode === "mutual-pairs" && !hasMutualShape(people.length, cycleLengths(assignment))) {
    return false;
  }
  return true;
}

/** Every valid assignment, by exhaustive search. Up to 10 people. */
export function allValidAssignments(input: DrawInput): Assignment[] {
  const people = [...input.participants];
  const n = people.length;
  if (n > 10) throw new Error("the reference enumerates at most 10 people");
  const excluded = excludedSet(input);
  const result: Assignment[] = [];
  const used = new Array<boolean>(n).fill(false);
  const picked: number[] = [];
  const visit = (i: number): void => {
    if (i === n) {
      const assignment: Record<string, string> = {};
      people.forEach((giver, k) => {
        assignment[giver] = people[picked[k]];
      });
      if (input.mode === "one-way" || hasMutualShape(n, cycleLengths(assignment))) {
        result.push(assignment);
      }
      return;
    }
    for (let j = 0; j < n; j += 1) {
      if (used[j] || !allowed(excluded, people[i], people[j])) continue;
      used[j] = true;
      picked.push(j);
      visit(i + 1);
      picked.pop();
      used[j] = false;
    }
  };
  visit(0);
  return result;
}

/** The failure SPEC.md rules 21-26 require, or null when a valid draw exists. Up to 10 people. */
export function expectedFailure(input: DrawInput): DrawFailure | null {
  const people = input.participants;
  if (people.length < 3) {
    return { kind: "too-few-participants", minimum: 3, actual: people.length };
  }
  const seen = new Set<string>();
  for (const p of people) {
    if (seen.has(p)) return { kind: "duplicate-participant", participant: p };
    seen.add(p);
  }
  for (const { a, b } of input.exclusions) {
    if (!seen.has(a)) return { kind: "unknown-participant", participant: a };
    if (!seen.has(b)) return { kind: "unknown-participant", participant: b };
  }
  const excluded = excludedSet(input);
  for (const giver of people) {
    if (!people.some((r) => allowed(excluded, giver, r))) {
      return { kind: "no-possible-recipient", participant: giver };
    }
  }
  if (allValidAssignments(input).length > 0) return null;
  if (
    input.mode === "mutual-pairs" &&
    allValidAssignments({ ...input, mode: "one-way" }).length > 0
  ) {
    return { kind: "mutual-pairs-impossible" };
  }
  return { kind: "impossible" };
}

/** A canonical string for an assignment, for counting. */
export function keyOf(assignment: Assignment): string {
  return Object.keys(assignment)
    .sort()
    .map((g) => `${g}>${assignment[g]}`)
    .join(",");
}
