import { describe, expect, it } from "vitest";
import { diffLock, frozenFiles } from "../scripts/acceptance-lock";

describe("acceptance.lock checker (CLAUDE.md rule 3)", () => {
  it("covers the contract, the index and the suite", () => {
    const files = frozenFiles();
    expect(files).toContain("src/core/contract.ts");
    expect(files).toContain("src/core/index.ts");
    expect(files).toContain("src/core/__acceptance__/reference.ts");
    expect(files.some((f) => f.startsWith("src/core/__acceptance__/part2."))).toBe(true);
  });

  it("reports a changed, a missing and an unrecorded file (so the check can fail)", () => {
    const expected = { "a.ts": "1", "b.ts": "2" };
    expect(diffLock(expected, { "a.ts": "1", "b.ts": "2" })).toEqual([]);
    expect(diffLock(expected, { "a.ts": "1", "b.ts": "9" })).toEqual(["changed: b.ts"]);
    expect(diffLock(expected, { "a.ts": "1" })).toEqual(["missing: b.ts"]);
    expect(diffLock(expected, { "a.ts": "1", "b.ts": "2", "c.ts": "3" })).toEqual([
      "not in the lock: c.ts",
    ]);
  });
});
