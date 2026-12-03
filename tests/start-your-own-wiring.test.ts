/**
 * Every "Start your own exchange" link must go through `startYourOwnUrl` (src/lib/start-your-own.ts),
 * which is null while the launch switch is off. Before the domain move, a link that skipped it would
 * invite people outside Connor's pilot group to start exchanges that email from draw.con.codes. The
 * template and component tests pass the helper's result in themselves, so this checks the callers: a
 * static read of the source, like tests/core-purity.test.ts.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__acceptance__" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const files = sourceFiles(join(ROOT, "src")).map((path) => ({
  path: relative(ROOT, path),
  text: readFileSync(path, "utf8"),
}));

/** Where a value is handed over: `startYourOwnUrl: <value>` in objects, `startYourOwnUrl={<value>}` in JSX. */
const HANDOFF = /startYourOwnUrl(?::\s*|=\{)([^,}\n]+)/g;

function handoffs(path: string): string[] {
  const file = files.find((f) => f.path === path);
  if (!file) throw new Error(`${path} is missing`);
  return [...file.text.matchAll(HANDOFF)].map((m) => m[1].trim()).filter((v) => !/^string\b/.test(v));
}

describe("Start your own links go through the launch switch", () => {
  it("every hand-over passes the helper's result or a prop that carries it, never a URL", () => {
    for (const { path, text } of files) {
      for (const m of text.matchAll(HANDOFF)) {
        const value = m[1].trim();
        if (/^string\b/.test(value)) continue; // a type annotation
        expect(value, `${path}: startYourOwnUrl handed ${value}`).toMatch(
          /^(startYourOwnUrl\("(allset|giver|email)"\)|props\.startYourOwnUrl|input\.startYourOwnUrl|startYourOwnUrl)$/,
        );
      }
    }
  });

  it("every email to people in an exchange carries the email link", () => {
    expect(handoffs("src/app/actions/join.ts")).toEqual(Array(3).fill('startYourOwnUrl("email")'));
    expect(handoffs("src/app/actions/nudge.ts")).toEqual(['startYourOwnUrl("email")']);
    expect(handoffs("src/lib/reveals.ts")).toEqual(['startYourOwnUrl("email")']);
    expect(handoffs("src/lib/reminder-send.ts")).toEqual(['startYourOwnUrl("email")']);
  });

  it("the all-set card and the giver-page section each get their own placement", () => {
    expect(handoffs("src/app/self-page.tsx")).toEqual(['startYourOwnUrl("allset")', 'startYourOwnUrl("giver")']);
    expect(handoffs("src/app/participant-panel.tsx")).toEqual(["props.startYourOwnUrl"]);
  });

  it("the organizer's set-up email has none", () => {
    expect(handoffs("src/app/actions/create.ts")).toEqual([]);
  });
});
