/** Generators for the draw's property tests. FROZEN: see SPEC.md. */
import fc from "fast-check";
import type { DrawInput, DrawMode, Exclusion } from "../contract";

export function ids(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `p${i}`);
}

/** A group of minN..maxN people in a shuffled join order, some exclusions, a mode and a seed. */
export function arbDrawInput(opts: { minN: number; maxN: number }): fc.Arbitrary<DrawInput> {
  return fc.integer({ min: opts.minN, max: opts.maxN }).chain((n) => {
    const people = ids(n);
    const pairs: [string, string][] = [];
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) pairs.push([people[i], people[j]]);
    }
    return fc
      .record({
        order: fc.shuffledSubarray(people, { minLength: n, maxLength: n }),
        exclusions: fc.subarray(pairs, { maxLength: Math.min(pairs.length, n + 2) }),
        flip: fc.array(fc.boolean(), { minLength: pairs.length, maxLength: pairs.length }),
        mode: fc.constantFrom<DrawMode>("one-way", "mutual-pairs"),
        seed: fc.string(),
      })
      .map(
        (r): DrawInput => ({
          participants: r.order,
          exclusions: r.exclusions.map(
            ([a, b], i): Exclusion => (r.flip[i] ? { a: b, b: a } : { a, b }),
          ),
          mode: r.mode,
          seed: r.seed,
        }),
      );
  });
}
