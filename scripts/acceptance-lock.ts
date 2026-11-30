/**
 * acceptance.lock: sha256 of every frozen file (CLAUDE.md rule 3). Run with Node 24's type
 * stripping: `node scripts/acceptance-lock.ts` checks, `--write` regenerates (only with Connor's
 * approval recorded in SPEC.md).
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const FROZEN = [
  "src/core/contract.ts",
  "src/core/index.ts",
  "src/core/__acceptance__",
  "scripts/acceptance-lock.ts",
  "stryker.config.json",
  "stryker.part1.config.json",
  "vitest.config.ts",
  "vitest.part1.config.ts",
];
export const LOCK_FILE = "acceptance.lock";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

export function frozenFiles(root: string = ROOT): string[] {
  return FROZEN.flatMap((entry) => {
    const path = join(root, entry);
    if (!existsSync(path)) return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  })
    .map((path) => relative(root, path).split(sep).join("/"))
    .sort();
}

export function hashFiles(root: string, files: string[]): Record<string, string> {
  return Object.fromEntries(
    files.map((file) => [file, createHash("sha256").update(readFileSync(join(root, file))).digest("hex")]),
  );
}

/** Human-readable differences between the recorded and the actual hashes; empty when they match. */
export function diffLock(expected: Record<string, string>, actual: Record<string, string>): string[] {
  const problems: string[] = [];
  for (const file of Object.keys(expected).sort()) {
    if (!(file in actual)) problems.push(`missing: ${file}`);
    else if (actual[file] !== expected[file]) problems.push(`changed: ${file}`);
  }
  for (const file of Object.keys(actual).sort()) {
    if (!(file in expected)) problems.push(`not in the lock: ${file}`);
  }
  return problems;
}

function main(): void {
  const actual = hashFiles(ROOT, frozenFiles(ROOT));
  const lockPath = join(ROOT, LOCK_FILE);
  if (process.argv.includes("--write")) {
    const body = {
      note: "sha256 of the frozen acceptance suite and contract. Regenerate only with Connor's approval recorded in SPEC.md.",
      files: actual,
    };
    writeFileSync(lockPath, `${JSON.stringify(body, null, 2)}\n`);
    console.log(`acceptance.lock written: ${Object.keys(actual).length} files`);
    return;
  }
  if (!existsSync(lockPath)) {
    console.error("acceptance.lock is missing. Run `npm run lock:update` (with Connor's approval).");
    process.exit(1);
  }
  const expected = (JSON.parse(readFileSync(lockPath, "utf8")) as { files: Record<string, string> }).files;
  const problems = diffLock(expected, actual);
  if (problems.length > 0) {
    console.error("The frozen acceptance suite changed without an acceptance.lock update:");
    for (const problem of problems) console.error(`  ${problem}`);
    console.error("A change needs Connor's approval recorded in SPEC.md, then `npm run lock:update`.");
    process.exit(1);
  }
  console.log(`acceptance.lock ok: ${Object.keys(actual).length} frozen files match`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
