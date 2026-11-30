/** SPEC.md rules 21-33: the draw. FROZEN. */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Assignment, DrawInput, Exclusion } from "../contract";
import { draw } from "../index";
import { arbDrawInput, ids } from "./arbitraries";
import {
  allValidAssignments,
  cycleLengths,
  expectedFailure,
  isValidAssignment,
  keyOf,
} from "./reference";

const SAMPLES = 20_000;
const MAX_TOTAL_VARIATION = 0.06;

/** Everyone excluded from everyone except their two neighbours on a ring. */
function ringExclusions(n: number): Exclusion[] {
  const people = ids(n);
  const exclusions: Exclusion[] = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const neighbours = j === i + 1 || (i === 0 && j === n - 1);
      if (!neighbours) exclusions.push({ a: people[i], b: people[j] });
    }
  }
  return exclusions;
}

describe("draw: input problems (SPEC rules 21-25)", () => {
  it("refuses fewer than 3 people", () => {
    expect(draw({ participants: ["a", "b"], exclusions: [], mode: "one-way", seed: "x" })).toEqual({
      ok: false,
      failure: { kind: "too-few-participants", minimum: 3, actual: 2 },
    });
  });

  it("names the first repeated id", () => {
    expect(
      draw({ participants: ["a", "b", "c", "b", "a"], exclusions: [], mode: "one-way", seed: "x" }),
    ).toEqual({ ok: false, failure: { kind: "duplicate-participant", participant: "b" } });
  });

  it("names the first unknown id in an exclusion, a before b", () => {
    const base = { participants: ["a", "b", "c"], mode: "one-way" as const, seed: "x" };
    expect(draw({ ...base, exclusions: [{ a: "a", b: "z" }] })).toEqual({
      ok: false,
      failure: { kind: "unknown-participant", participant: "z" },
    });
    expect(draw({ ...base, exclusions: [{ a: "y", b: "z" }] })).toEqual({
      ok: false,
      failure: { kind: "unknown-participant", participant: "y" },
    });
  });

  it("ignores an exclusion of someone with themselves", () => {
    const base: DrawInput = { participants: ids(4), exclusions: [], mode: "one-way", seed: "s" };
    expect(draw({ ...base, exclusions: [{ a: "p2", b: "p2" }] })).toEqual(draw(base));
  });

  it("names the first person with no possible recipient", () => {
    const exclusions: Exclusion[] = [
      { a: "p2", b: "p0" },
      { a: "p2", b: "p1" },
      { a: "p2", b: "p3" },
    ];
    expect(
      draw({ participants: ["p3", "p2", "p1", "p0"], exclusions, mode: "one-way", seed: "x" }),
    ).toEqual({ ok: false, failure: { kind: "no-possible-recipient", participant: "p2" } });
  });
});

describe("draw: agrees with the brute-force reference (SPEC rules 26-30)", () => {
  it("returns a valid draw exactly when one exists, else the reference's failure", () => {
    fc.assert(
      fc.property(arbDrawInput({ minN: 3, maxN: 8 }), (input) => {
        const expected = expectedFailure(input);
        const result = draw(input);
        if (expected === null) {
          expect(result.ok).toBe(true);
          if (result.ok) expect(isValidAssignment(input, result.assignment)).toBe(true);
        } else {
          expect(result).toEqual({ ok: false, failure: expected });
        }
      }),
      { numRuns: 300 },
    );
  });

  it("mutual pairs with an odd count form exactly one trio", () => {
    for (const n of [3, 5, 7]) {
      const input: DrawInput = { participants: ids(n), exclusions: [], mode: "mutual-pairs", seed: `odd-${n}` };
      const result = draw(input);
      expect(result.ok).toBe(true);
      if (result.ok) expect(isValidAssignment(input, result.assignment)).toBe(true);
    }
  });

  it("finds the only draws in a 10-person ring, and can reach all four", () => {
    const base = { participants: ids(10), exclusions: ringExclusions(10), mode: "one-way" as const };
    const valid = new Set(allValidAssignments({ ...base, seed: "" }).map(keyOf));
    expect(valid.size).toBe(4);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i += 1) {
      const result = draw({ ...base, seed: `ring-${i}` });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(valid.has(keyOf(result.assignment))).toBe(true);
      seen.add(keyOf(result.assignment));
    }
    expect(seen).toEqual(valid);
  });

  it("finds both mutual draws in a 10-person ring, and can reach both", () => {
    const base = { participants: ids(10), exclusions: ringExclusions(10), mode: "mutual-pairs" as const };
    const valid = new Set(allValidAssignments({ ...base, seed: "" }).map(keyOf));
    expect(valid.size).toBe(2);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i += 1) {
      const result = draw({ ...base, seed: `mutual-ring-${i}` });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(valid.has(keyOf(result.assignment))).toBe(true);
      seen.add(keyOf(result.assignment));
    }
    expect(seen).toEqual(valid);
  });

  it("says mutual pairs are impossible in a 9-person ring, where one-way works", () => {
    const input: DrawInput = {
      participants: ids(9),
      exclusions: ringExclusions(9),
      mode: "mutual-pairs",
      seed: "x",
    };
    expect(expectedFailure(input)).toEqual({ kind: "mutual-pairs-impossible" });
    expect(draw(input)).toEqual({ ok: false, failure: { kind: "mutual-pairs-impossible" } });
    const oneWay = draw({ ...input, mode: "one-way" });
    expect(oneWay.ok).toBe(true);
    if (oneWay.ok) expect(isValidAssignment({ ...input, mode: "one-way" }, oneWay.assignment)).toBe(true);
  });

  it("reports an impossible 10-person group as impossible", () => {
    const people = ids(10);
    const exclusions: Exclusion[] = [
      { a: "p0", b: "p1" },
      { a: "p0", b: "p2" },
      { a: "p1", b: "p2" },
    ];
    for (const giver of ["p0", "p1", "p2"]) {
      for (const other of ["p5", "p6", "p7", "p8", "p9"]) exclusions.push({ a: giver, b: other });
    }
    const input: DrawInput = { participants: people, exclusions, mode: "one-way", seed: "x" };
    expect(expectedFailure(input)).toEqual({ kind: "impossible" });
    expect(draw(input)).toEqual({ ok: false, failure: { kind: "impossible" } });
  });

  it("says when only mutual pairs are impossible", () => {
    const exclusions: Exclusion[] = [];
    for (const a of ["p0", "p1", "p2"]) {
      for (const b of ["p3", "p4", "p5"]) exclusions.push({ a, b });
    }
    const input: DrawInput = { participants: ids(6), exclusions, mode: "mutual-pairs", seed: "x" };
    expect(draw(input)).toEqual({ ok: false, failure: { kind: "mutual-pairs-impossible" } });
    const oneWay = draw({ ...input, mode: "one-way" });
    expect(oneWay.ok).toBe(true);
  });
});

describe("draw: determinism (SPEC rule 31)", () => {
  it("gives the same draw for the same input and seed", () => {
    fc.assert(
      fc.property(arbDrawInput({ minN: 3, maxN: 12 }), (input) => {
        const copy: DrawInput = {
          participants: [...input.participants],
          exclusions: input.exclusions.map((e) => ({ ...e })),
          mode: input.mode,
          seed: input.seed,
        };
        expect(draw(copy)).toEqual(draw(input));
      }),
      { numRuns: 200 },
    );
  });
});

describe("draw: every valid draw is equally likely (SPEC rule 32)", () => {
  const cases: { name: string; input: Omit<DrawInput, "seed"> }[] = [
    { name: "5 people, no exclusions", input: { participants: ids(5), exclusions: [], mode: "one-way" } },
    {
      name: "4 people, one excluded pair",
      input: { participants: ids(4), exclusions: [{ a: "p1", b: "p2" }], mode: "one-way" },
    },
    { name: "5 people, mutual pairs", input: { participants: ids(5), exclusions: [], mode: "mutual-pairs" } },
    {
      name: "6 people, three couples",
      input: {
        participants: ids(6),
        exclusions: [
          { a: "p0", b: "p1" },
          { a: "p2", b: "p3" },
          { a: "p4", b: "p5" },
        ],
        mode: "one-way",
      },
    },
  ];

  for (const c of cases) {
    it(c.name, () => {
      const valid = allValidAssignments({ ...c.input, seed: "" });
      const byKey = new Map<string, Assignment>(valid.map((a) => [keyOf(a), a]));
      const counts = new Map<string, number>(valid.map((a) => [keyOf(a), 0]));
      for (let i = 0; i < SAMPLES; i += 1) {
        const result = draw({ ...c.input, seed: `seed-${i}` });
        if (!result.ok) throw new Error(`a feasible group failed: ${JSON.stringify(result)}`);
        const key = keyOf(result.assignment);
        const count = counts.get(key);
        if (count === undefined) throw new Error(`an invalid draw came back: ${key}`);
        counts.set(key, count + 1);
      }
      for (const giver of c.input.participants) {
        const possible = new Set(valid.map((a) => a[giver]));
        const reached = new Set(
          [...counts.entries()]
            .filter(([, n]) => n > 0)
            .map(([key]) => (byKey.get(key) as Assignment)[giver]),
        );
        expect(reached).toEqual(possible);
      }
      let distance = 0;
      for (const n of counts.values()) distance += Math.abs(n / SAMPLES - 1 / valid.length);
      expect(distance / 2).toBeLessThan(MAX_TOTAL_VARIATION);
    });
  }
});

describe("draw: the seed matters at every size (SPEC rule 32, added 2026-11-29)", () => {
  /** Couples p0-p1, p2-p3, ... who must not draw each other. */
  function couples(people: string[]): Exclusion[] {
    const exclusions: Exclusion[] = [];
    for (let i = 0; i + 1 < people.length; i += 2) exclusions.push({ a: people[i], b: people[i + 1] });
    return exclusions;
  }

  for (const n of [13, 20, 30]) {
    for (const mode of ["one-way", "mutual-pairs"] as const) {
      it(`${n} people in couples, ${mode}: different seeds give different draws`, () => {
        const people = ids(n);
        const base = { participants: people, exclusions: couples(people), mode };
        const distinct = new Set<string>();
        const reached = new Map<string, Set<string>>(people.map((p) => [p, new Set<string>()]));
        for (let i = 0; i < 200; i += 1) {
          const input: DrawInput = { ...base, seed: `large-${i}` };
          const result = draw(input);
          expect(result.ok).toBe(true);
          if (!result.ok) return;
          expect(isValidAssignment(input, result.assignment)).toBe(true);
          expect(draw(input)).toEqual(result);
          distinct.add(keyOf(result.assignment));
          for (const p of people) (reached.get(p) as Set<string>).add(result.assignment[p]);
        }
        expect(distinct.size).toBeGreaterThanOrEqual(190);
        for (const p of people) expect((reached.get(p) as Set<string>).size).toBeGreaterThanOrEqual(8);
      });
    }
  }

  it("14 people, one-way: some draws pair two people who drew each other, and some don't", () => {
    const people = ids(14);
    let withPair = 0;
    for (let i = 0; i < 400; i += 1) {
      const result = draw({ participants: people, exclusions: [], mode: "one-way", seed: `loops-${i}` });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      if (cycleLengths(result.assignment).includes(2)) withPair += 1;
    }
    expect(withPair).toBeGreaterThanOrEqual(40);
    expect(withPair).toBeLessThanOrEqual(360);
  });
});

describe("draw: speed (SPEC rule 33)", () => {
  it("draws 100 people in couples in under 2 seconds, in both modes", () => {
    const people = ids(100);
    const exclusions: Exclusion[] = Array.from({ length: 50 }, (_, i) => ({
      a: people[2 * i],
      b: people[2 * i + 1],
    }));
    for (const mode of ["one-way", "mutual-pairs"] as const) {
      const input: DrawInput = { participants: people, exclusions, mode, seed: "speed" };
      const start = performance.now();
      const result = draw(input);
      const elapsed = performance.now() - start;
      expect(result.ok).toBe(true);
      if (result.ok) expect(isValidAssignment(input, result.assignment)).toBe(true);
      expect(elapsed).toBeLessThan(2000);
    }
  });
});
