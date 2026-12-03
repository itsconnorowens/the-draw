import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { START_YOUR_OWN } from "../content/growth";
import type { Answers, GiverView } from "../src/core/contract";
import { AnswersFlow } from "../src/app/answers-flow";
import { GiverPanel } from "../src/app/giver-panel";
import type { ExchangeSettings } from "../src/lib/exchange";
import { startYourOwnUrl } from "../src/lib/start-your-own";

// Vitest has no `@/` alias (vitest.config.ts is under the acceptance lock), so the page components' own
// `@/` imports are pointed at the real modules here.
vi.mock("@/lib/answers", () => import("../src/lib/answers"));
vi.mock("@/lib/labels", () => import("../src/lib/labels"));
vi.mock("@/lib/time", () => import("../src/lib/time"));
vi.mock("@/lib/vibe", () => import("../src/lib/vibe"));

const BASE = "https://draw.example.com";

beforeEach(() => vi.stubEnv("APP_URL", BASE));
afterEach(() => vi.unstubAllEnvs());

const launch = (on: boolean) => vi.stubEnv("PUBLIC_LAUNCH", on ? "on" : "");

/** React escapes apostrophes in text, so compare against the escaped copy. */
const html = (s: string) => s.replace(/&/g, "&amp;").replace(/'/g, "&#x27;");

describe("startYourOwnUrl", () => {
  it("is null for every placement while the launch switch is off", () => {
    launch(false);
    for (const ref of ["allset", "giver", "email"] as const) expect(startYourOwnUrl(ref)).toBeNull();
  });

  it("is an absolute start link carrying its placement once the switch is on", () => {
    launch(true);
    expect(startYourOwnUrl("allset")).toBe(`${BASE}/start?ref=allset`);
    expect(startYourOwnUrl("giver")).toBe(`${BASE}/start?ref=giver`);
    expect(startYourOwnUrl("email")).toBe(`${BASE}/start?ref=email`);
  });

  it("reads only the exact value on", () => {
    expect(startYourOwnUrl("giver", { PUBLIC_LAUNCH: "true" })).toBeNull();
    expect(startYourOwnUrl("giver", { PUBLIC_LAUNCH: "on" })).toBe(`${BASE}/start?ref=giver`);
  });
});

const answers: Answers = {
  taps: { "keep-or-do": "a" },
  prompts: [
    { promptId: "saturday-smell", text: "Coffee and pancakes" },
    { promptId: "small-ritual", text: "A walk before work" },
  ],
  pleaseNo: "",
  oneWish: "",
};

function allSet(props: { answered: boolean; url: string | null }): string {
  return renderToStaticMarkup(
    createElement(AnswersFlow, {
      name: "Sam",
      exchangeName: "Example swap",
      answers: props.answered ? answers : null,
      answered: props.answered,
      funnyTap: false,
      drawDate: "Sunday, December 13",
      facts: [["Names drawn", "Sunday, December 13"]],
      save: async () => null,
      startYourOwnUrl: props.url,
    }),
  );
}

describe("the all-set card", () => {
  it("is absent while the launch switch is off", () => {
    launch(false);
    const page = allSet({ answered: true, url: startYourOwnUrl("allset") });
    expect(page).toContain("Edit my answers");
    expect(page).not.toContain(START_YOUR_OWN.button);
    expect(page).not.toContain(START_YOUR_OWN.allSet.heading);
    expect(page).not.toContain("/start");
  });

  it("ends the all-set screen, after Edit, once the switch is on", () => {
    launch(true);
    const page = allSet({ answered: true, url: startYourOwnUrl("allset") });
    expect(page).toContain(START_YOUR_OWN.allSet.heading);
    expect(page).toContain(html(START_YOUR_OWN.allSet.body));
    expect(page).toContain(`<a href="${BASE}/start?ref=allset"`);
    expect(page).toContain(`>${START_YOUR_OWN.button}</a>`);
    expect(page.indexOf(START_YOUR_OWN.allSet.heading)).toBeGreaterThan(page.indexOf("Edit my answers"));
    // A plain secondary button: the offset shadow stays on Edit, the screen's one primary action.
    const link = page.slice(page.indexOf(`<a href="${BASE}/start`), page.indexOf(`${START_YOUR_OWN.button}</a>`));
    expect(link).not.toContain("shadow");
    expect(page.match(/shadow-\[5px_5px_0/g)).toHaveLength(1);
  });

  it("never shows on the questionnaire itself, even with the switch on", () => {
    launch(true);
    const page = allSet({ answered: false, url: startYourOwnUrl("allset") });
    expect(page).toContain("<form");
    expect(page).not.toContain(START_YOUR_OWN.button);
  });
});

const view: GiverView = {
  exchangeName: "Example swap",
  partyAt: Date.UTC(2026, 11, 22, 3),
  budget: { min: 30, max: 50 },
  recipientName: "Ana",
  recipientAnswered: true,
  taps: { "keep-or-do": "a" },
  prompts: [{ promptId: "saturday-smell", text: "Coffee and pancakes" }],
  pleaseNo: "",
  hasOneWish: true,
  oneWish: null,
};

const settings: ExchangeSettings = {
  id: "x1",
  name: "Example swap",
  partyAt: view.partyAt,
  drawAt: Date.UTC(2026, 11, 14, 3),
  budget: view.budget,
  organizerParticipantId: null,
  joinCode: "k3xq9ve2pd",
  timeZone: "America/Los_Angeles",
  houseRule: "sincere",
  receiptAsk: false,
  drawnAt: null,
  drawMode: null,
};

function giverPage(url: string | null): string {
  return renderToStaticMarkup(createElement(GiverPanel, { view, settings, stuck: async () => null, startYourOwnUrl: url }));
}

describe("the end of the giver page", () => {
  it("is absent while the launch switch is off", () => {
    launch(false);
    const page = giverPage(startYourOwnUrl("giver"));
    expect(page).toContain("Still stuck?");
    expect(page).not.toContain(START_YOUR_OWN.button);
    expect(page).not.toContain(START_YOUR_OWN.giver.heading);
  });

  it("is the sheet's last block, after Still stuck?, once the switch is on", () => {
    launch(true);
    const page = giverPage(startYourOwnUrl("giver"));
    expect(page).toContain(START_YOUR_OWN.giver.heading);
    expect(page).toContain(html(START_YOUR_OWN.giver.body));
    expect(page).toContain(`<a href="${BASE}/start?ref=giver"`);
    expect(page.indexOf(START_YOUR_OWN.giver.heading)).toBeGreaterThan(page.indexOf("Still stuck?"));
    // Under a dashed line, the last thing in the sheet; the reveal's head and sheet markers are untouched.
    const section = page.slice(page.lastIndexOf("<section"));
    expect(section).toMatch(/^<section class="[^"]*border-t-2 border-dashed border-dash[^"]*"><h2/);
    expect(section).toContain(`${START_YOUR_OWN.giver.heading}</h2>`);
    expect(section).toContain(`>${START_YOUR_OWN.button}</a></section></div>`);
    expect(page.match(/data-reveal="head"/g)).toHaveLength(1);
    expect(page.match(/data-reveal="sheet"/g)).toHaveLength(1);
  });
});
