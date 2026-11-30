import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { findImpurities } from "./purity";

const CORE = fileURLToPath(new URL("../src/core", import.meta.url));

function coreSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== "__acceptance__") files.push(...coreSourceFiles(path));
    } else if (name.endsWith(".ts") && !name.endsWith(".test.ts")) {
      files.push(path);
    }
  }
  return files;
}

describe("the core is pure (CLAUDE.md rule 4)", () => {
  it("finds the core's source files", () => {
    expect(coreSourceFiles(CORE).length).toBeGreaterThanOrEqual(7);
  });

  it("no core file imports React, Next, Node, a database, or reads the clock or randomness", () => {
    const problems = coreSourceFiles(CORE).flatMap((file) =>
      findImpurities(readFileSync(file, "utf8")).map((label) => `${relative(CORE, file)}: ${label}`),
    );
    expect(problems).toEqual([]);
  });

  it("the checker rejects impure source (so the test above can fail)", () => {
    expect(findImpurities(`import { useState } from "react";`)).toContain("a react import");
    expect(findImpurities(`import { headers } from "next/headers";`)).toContain("a next import");
    expect(findImpurities(`import { readFileSync } from "node:fs";`)).toContain("a node built-in import");
    expect(findImpurities(`import { neon } from "@neondatabase/serverless";`)).toContain(
      "a database or email import",
    );
    expect(findImpurities(`const w = window.innerWidth;`)).toContain("a browser global");
    expect(findImpurities(`const r = Math.random();`)).toContain("Math.random (use the seed)");
    expect(findImpurities(`const t = Date.now();`)).toContain(
      "the current time (take now as an argument)",
    );
    expect(findImpurities(`const t = new Date();`)).toContain(
      "the current time (take now as an argument)",
    );
    expect(findImpurities(`export const add = (a: number, b: number) => a + b;`)).toEqual([]);
    expect(findImpurities(`// window.alert is mentioned only in a comment\nexport const x = 1;`)).toEqual(
      [],
    );
  });
});
