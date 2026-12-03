import { describe, expect, it } from "vitest";
import { PRIVACY, withContact } from "../content/privacy";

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
