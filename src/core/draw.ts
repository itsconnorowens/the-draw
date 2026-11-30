import type { Assignment, DrawFailure, DrawInput, DrawResult, ParticipantId } from "./contract";

/**
 * SPEC.md rules 21-33.
 * Up to 12 people, the draw is an exact uniform choice among the valid assignments.
 * Above that, it is a deterministic perfect matching (the speed case is a hundred people).
 */
const EXACT_UP_TO = 12;

export function draw(input: DrawInput): DrawResult {
  const early = earlyFailure(input);
  if (early !== null) return { ok: false, failure: early };

  const people = input.participants;
  const allowed = allowedMatrix(people, input.exclusions);
  if (people.length <= EXACT_UP_TO) return exactDraw(people, allowed, input.mode, input.seed);
  return largeDraw(people, allowed, input.mode);
}

function earlyFailure(input: DrawInput): DrawFailure | null {
  const people = input.participants;
  if (people.length < 3) {
    return { kind: "too-few-participants", minimum: 3, actual: people.length };
  }
  const seen = new Set<string>();
  for (const person of people) {
    if (seen.has(person)) return { kind: "duplicate-participant", participant: person };
    seen.add(person);
  }
  for (const exclusion of input.exclusions) {
    if (!seen.has(exclusion.a)) return { kind: "unknown-participant", participant: exclusion.a };
    if (!seen.has(exclusion.b)) return { kind: "unknown-participant", participant: exclusion.b };
  }
  const allowed = allowedMatrix(people, input.exclusions);
  for (let giver = 0; giver < people.length; giver += 1) {
    let open = false;
    for (let recipient = 0; recipient < people.length; recipient += 1) {
      if (allowed[giver][recipient]) open = true;
    }
    if (!open) return { kind: "no-possible-recipient", participant: people[giver] };
  }
  return null;
}

/** Exclusions apply in both directions. A person is never an allowed recipient of themselves. */
function allowedMatrix(
  people: readonly ParticipantId[],
  exclusions: DrawInput["exclusions"],
): boolean[][] {
  const n = people.length;
  const indexOf = new Map<string, number>();
  for (let i = 0; i < n; i += 1) indexOf.set(people[i], i);
  const allowed: boolean[][] = [];
  for (let giver = 0; giver < n; giver += 1) {
    const row: boolean[] = [];
    for (let recipient = 0; recipient < n; recipient += 1) row.push(giver !== recipient);
    allowed.push(row);
  }
  for (const exclusion of exclusions) {
    const a = indexOf.get(exclusion.a) as number;
    const b = indexOf.get(exclusion.b) as number;
    // The diagonal is already closed, so an exclusion of someone with themselves changes nothing.
    allowed[a][b] = false;
    allowed[b][a] = false;
  }
  return allowed;
}

function exactDraw(
  people: readonly ParticipantId[],
  allowed: boolean[][],
  mode: DrawInput["mode"],
  seed: string,
): DrawResult {
  if (mode === "mutual-pairs") {
    const options = mutualPermutations(allowed);
    if (options.length === 0) return { ok: false, failure: missingKind(allowed, mode) };
    return { ok: true, assignment: assignmentFrom(people, options[uniformIndex(seed, options.length)]) };
  }
  const ways = oneWayWays(allowed);
  const total = ways[0][0];
  if (total === 0) return { ok: false, failure: { kind: "impossible" } };
  return {
    ok: true,
    assignment: assignmentFrom(people, unrank(allowed, ways, uniformIndex(seed, total))),
  };
}

function largeDraw(
  people: readonly ParticipantId[],
  allowed: boolean[][],
  mode: DrawInput["mode"],
): DrawResult {
  const perm = mode === "mutual-pairs" ? firstEvenPairs(allowed) : firstMatching(allowed);
  if (perm === null) return { ok: false, failure: missingKind(allowed, mode) };
  return { ok: true, assignment: assignmentFrom(people, perm) };
}

function missingKind(allowed: boolean[][], mode: DrawInput["mode"]): DrawFailure {
  if (mode === "mutual-pairs" && oneWayWays(allowed)[0][0] > 0) {
    return { kind: "mutual-pairs-impossible" };
  }
  return { kind: "impossible" };
}

/** ways[giver][used] is how many ways remain to assign that giver and the ones after them. */
function oneWayWays(allowed: boolean[][]): number[][] {
  const n = allowed.length;
  const size = 1 << n;
  const ways: number[][] = [];
  for (let giver = 0; giver <= n; giver += 1) {
    const row: number[] = [];
    for (let mask = 0; mask < size; mask += 1) row.push(0);
    ways.push(row);
  }
  ways[n][size - 1] = 1;
  for (let giver = n - 1; giver >= 0; giver -= 1) {
    for (let mask = 0; mask < size; mask += 1) {
      let count = 0;
      for (let recipient = 0; recipient < n; recipient += 1) {
        const bit = 1 << recipient;
        if ((mask & bit) !== 0 || !allowed[giver][recipient]) continue;
        count += ways[giver + 1][mask | bit];
      }
      ways[giver][mask] = count;
    }
  }
  return ways;
}

function unrank(allowed: boolean[][], ways: number[][], index: number): number[] {
  const n = allowed.length;
  const perm: number[] = [];
  let mask = 0;
  let remaining = index;
  for (let giver = 0; giver < n; giver += 1) {
    for (let recipient = 0; recipient < n; recipient += 1) {
      const bit = 1 << recipient;
      if ((mask & bit) !== 0 || !allowed[giver][recipient]) continue;
      const count = ways[giver + 1][mask | bit];
      if (remaining < count) {
        perm.push(recipient);
        mask |= bit;
        break;
      }
      remaining -= count;
    }
  }
  return perm;
}

/** Every mutual-pairs assignment: all pairs, or all pairs plus one trio when the count is odd. */
function mutualPermutations(allowed: boolean[][]): number[][] {
  const n = allowed.length;
  const found: number[][] = [];
  const perm = new Array<number>(n).fill(-1);
  const used = new Array<boolean>(n).fill(false);

  const pairFrom = (start: number): void => {
    let giver = start;
    while (giver < n && used[giver]) giver += 1;
    if (giver === n) {
      found.push(perm.slice());
      return;
    }
    used[giver] = true;
    for (let recipient = giver + 1; recipient < n; recipient += 1) {
      if (used[recipient] || !allowed[giver][recipient]) continue;
      used[recipient] = true;
      perm[giver] = recipient;
      perm[recipient] = giver;
      pairFrom(giver + 1);
      used[recipient] = false;
      perm[giver] = -1;
      perm[recipient] = -1;
    }
    used[giver] = false;
  };

  if (n % 2 === 0) {
    pairFrom(0);
    return found;
  }

  for (let a = 0; a < n; a += 1) {
    for (let b = a + 1; b < n; b += 1) {
      if (!allowed[a][b]) continue;
      for (let c = b + 1; c < n; c += 1) {
        if (!allowed[a][c] || !allowed[b][c]) continue;
        used[a] = true;
        used[b] = true;
        used[c] = true;
        perm[a] = b;
        perm[b] = c;
        perm[c] = a;
        pairFrom(0);
        perm[a] = c;
        perm[c] = b;
        perm[b] = a;
        pairFrom(0);
        used[a] = false;
        used[b] = false;
        used[c] = false;
        perm[a] = -1;
        perm[b] = -1;
        perm[c] = -1;
      }
    }
  }
  return found;
}

/** Bipartite matching: a one-way draw, which may contain cycles of any length above 1. */
function firstMatching(allowed: boolean[][]): number[] | null {
  const n = allowed.length;
  const giverOf = new Array<number>(n).fill(-1);
  const seen = new Array<boolean>(n).fill(false);
  const visit = (giver: number): boolean => {
    for (let recipient = 0; recipient < n; recipient += 1) {
      if (!allowed[giver][recipient] || seen[recipient]) continue;
      seen[recipient] = true;
      const previous = giverOf[recipient];
      if (previous === -1 || visit(previous)) {
        giverOf[recipient] = giver;
        return true;
      }
    }
    return false;
  };
  for (let giver = 0; giver < n; giver += 1) {
    seen.fill(false);
    if (!visit(giver)) return null;
  }
  const perm: number[] = [];
  for (let giver = 0; giver < n; giver += 1) perm.push(-1);
  for (let recipient = 0; recipient < n; recipient += 1) perm[giverOf[recipient]] = recipient;
  return perm;
}

/** First perfect pairing in index order. The hundred-person couple case resolves on the first pass. */
function firstEvenPairs(allowed: boolean[][]): number[] | null {
  const n = allowed.length;
  const perm = new Array<number>(n).fill(-1);
  const used = new Array<boolean>(n).fill(false);
  const search = (start: number): boolean => {
    let giver = start;
    while (giver < n && used[giver]) giver += 1;
    if (giver === n) return true;
    used[giver] = true;
    for (let recipient = giver + 1; recipient < n; recipient += 1) {
      if (used[recipient] || !allowed[giver][recipient]) continue;
      used[recipient] = true;
      perm[giver] = recipient;
      perm[recipient] = giver;
      if (search(giver + 1)) return true;
      used[recipient] = false;
      perm[giver] = -1;
      perm[recipient] = -1;
    }
    used[giver] = false;
    return false;
  };
  if (!search(0)) return null;
  return perm;
}

function assignmentFrom(people: readonly ParticipantId[], perm: readonly number[]): Assignment {
  const assignment: { [id: string]: ParticipantId } = {};
  for (let i = 0; i < people.length; i += 1) assignment[people[i]] = people[perm[i]];
  return assignment;
}

/** FNV-1a mixed with a finalizer, so nearby seeds (`seed-0`, `seed-1`, …) spread across the draws. */
function uniformIndex(seed: string, count: number): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  hash = (hash ^ (hash >>> 16)) >>> 0;
  return hash % count;
}
