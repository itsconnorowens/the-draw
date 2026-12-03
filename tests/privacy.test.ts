import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PRIVACY, withContact } from "../content/privacy";

const PLACEHOLDER = "[the contact address, still to choose]";
const count = (html: string, s: string) => html.split(s).length - 1;

async function renderPrivacy() {
  const { default: Privacy } = await import("../src/app/privacy/page");
  return renderToStaticMarkup(createElement(Privacy));
}

/** The page as rendered, so a page that skipped withContact (or passed it null) is caught. */
describe("the Privacy page as rendered", () => {
  afterEach(() => {
    vi.doUnmock("../content/privacy");
    vi.resetModules();
  });

  it("shows the placeholder in both places, and never a raw {contact}, until an address is chosen", async () => {
    vi.resetModules();
    const html = await renderPrivacy();
    expect(html).not.toContain("{contact}");
    expect(count(html, PLACEHOLDER)).toBe(2);
  });

  it("shows the address in both places once one is chosen", async () => {
    vi.resetModules();
    vi.doMock("../content/privacy", async (importOriginal) => {
      const real = await importOriginal<typeof import("../content/privacy")>();
      const contact = "hello@example.com";
      return { ...real, PRIVACY_CONTACT: contact, withContact: (line: string, c: string | null = contact) => real.withContact(line, c) };
    });
    const html = await renderPrivacy();
    expect(html).not.toContain("{contact}");
    expect(html).not.toContain(PLACEHOLDER);
    expect(count(html, "hello@example.com")).toBe(2);
  });
});

describe("the Privacy page's contact", () => {
  it("shows a placeholder until Connor chooses an address", () => {
    expect(withContact(PRIVACY.questions, null)).toBe("Questions about this page: email [the contact address, still to choose].");
  });

  it("fills in every {contact}", () => {
    const lines = [...PRIVACY.sections.flatMap((s) => s.items), PRIVACY.questions].map((l) => withContact(l, "hi@example.com"));
    expect(lines.join(" ")).not.toContain("{contact}");
    expect(lines.filter((l) => l.includes("hi@example.com"))).toHaveLength(2);
  });

  it("makes no 'no ads' promise (the growth plan leaves how The Draw pays for itself open)", () => {
    const text = JSON.stringify(PRIVACY).toLowerCase();
    expect(text).not.toMatch(/\bads?\b|advertis/);
  });
});
