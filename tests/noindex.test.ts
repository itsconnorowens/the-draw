import { afterEach, describe, expect, it, vi } from "vitest";
// Next's own compiler for header sources: `next build` uses it to write routes-manifest.json.
import { buildCustomRoute } from "next/dist/lib/build-custom-route.js";

// Vitest has no `@/` alias (vitest.config.ts is under the acceptance lock), so the page's own `@/`
// imports are pointed at the real modules here.
vi.mock("@/lib/launch", () => import("../src/lib/launch"));
vi.mock("@/lib/ref", () => import("../src/lib/ref"));
vi.mock("@/lib/vibe", () => import("../src/lib/vibe"));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const STATES = {
  "both switches off": { PUBLIC_LAUNCH: "", SEARCH_INDEXING: "" },
  "indexing on without the launch": { PUBLIC_LAUNCH: "", SEARCH_INDEXING: "on" },
  "launch on, indexing off": { PUBLIC_LAUNCH: "on", SEARCH_INDEXING: "" },
  "both switches on": { PUBLIC_LAUNCH: "on", SEARCH_INDEXING: "on" },
} as const;

/** Every page that must stay out of search whatever the switches say. */
const PRIVATE = [
  "/p/abc123",
  "/o/abc123",
  "/o/abc123/me",
  "/j/abc123",
  "/j/abc123/join",
  "/start",
  "/privacy",
  "/api/reminders",
  "/nonexistent",
];

/** next.config.ts reads the switches when it loads, so each state imports it afresh. */
async function headerRules(env: Record<string, string>) {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  vi.resetModules();
  const { default: config } = await import("../next.config");
  if (!config.headers) throw new Error("next.config.ts sets no headers");
  const rules = await config.headers();
  const matching = (key: string, value: RegExp) => {
    const sources = rules
      .filter((rule) => rule.headers.some((h) => h.key === key && value.test(h.value)))
      .map((rule) => new RegExp(buildCustomRoute("header", rule).regex));
    return (path: string) => sources.some((source) => source.test(path));
  };
  return { noindex: matching("X-Robots-Tag", /noindex/), noReferrer: matching("Referrer-Policy", /^no-referrer$/) };
}

describe("X-Robots-Tag: noindex", () => {
  for (const [state, env] of Object.entries(STATES)) {
    it(`is on every private page, with ${state}`, async () => {
      const { noindex } = await headerRules(env);
      for (const path of PRIVATE) expect(noindex(path), path).toBe(true);
    });

    it(`keeps private links out of Referer headers on every page, with ${state}`, async () => {
      const { noReferrer } = await headerRules(env);
      for (const path of ["/", ...PRIVATE]) expect(noReferrer(path), path).toBe(true);
    });
  }

  for (const state of ["both switches off", "indexing on without the launch", "launch on, indexing off"] as const) {
    it(`is on the home page too, with ${state}`, async () => {
      const { noindex } = await headerRules(STATES[state]);
      expect(noindex("/")).toBe(true);
    });
  }

  it("leaves out only the home page, robots.txt and the sitemap once indexing is on", async () => {
    const { noindex } = await headerRules(STATES["both switches on"]);
    for (const path of ["/", "/robots.txt", "/sitemap.xml"]) expect(noindex(path), path).toBe(false);
  });
});

describe("the home page's robots meta tag", () => {
  async function homeRobots(env: Record<string, string>) {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    vi.resetModules();
    const { metadata } = await import("../src/app/page");
    return metadata.robots;
  }

  for (const state of ["both switches off", "indexing on without the launch", "launch on, indexing off"] as const) {
    it(`says noindex, with ${state}`, async () => {
      expect(await homeRobots(STATES[state])).toEqual({ index: false, follow: false });
    });
  }

  it("says index once indexing is on", async () => {
    expect(await homeRobots(STATES["both switches on"])).toEqual({ index: true, follow: true });
  });
});
