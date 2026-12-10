import { describe, expect, it } from "vitest";
import type { Answers, Exchange } from "../src/core/contract";
import { THEME_COLOR, selfPageField } from "../src/lib/field";

const answers: Answers = { taps: {}, prompts: [{ promptId: "rough-day", text: "chips" }], pleaseNo: "", oneWish: "" };

const person = (id: string) => ({ id, name: id, email: `${id}@example.com`, answers, firstCompletedAt: 1, lastNudgedAt: null });

/** Sam, Ana and Theo, who joined after the draw; the rule reads only the draw and the opened envelopes. */
function exchange(over: Pick<Exchange, "assignment" | "revealOpened">): Exchange {
  return {
    name: "Swap",
    organizerEmail: "org@example.com",
    organizerParticipantId: null,
    partyAt: 2,
    drawAt: 1,
    budget: { min: 30, max: 50 },
    participants: [person("sam"), person("ana"), person("theo")],
    exclusions: [],
    stuck: {},
    keepCheck: {},
    ...over,
  };
}

const drawn = { sam: "ana", ana: "sam" };

describe("the page colour of a person's own page, which sets the browser bar", () => {
  it("is marigold before the draw", () => {
    expect(selfPageField(exchange({ assignment: null, revealOpened: {} }), "sam")).toBe("marigold");
  });

  it("is cobalt on the sealed envelope after the draw", () => {
    expect(selfPageField(exchange({ assignment: drawn, revealOpened: {} }), "sam")).toBe("cobalt");
  });

  it("stays cobalt on the giver page once the envelope is open", () => {
    expect(selfPageField(exchange({ assignment: drawn, revealOpened: { sam: true } }), "sam")).toBe("cobalt");
  });

  it("is marigold for someone who isn't in the draw, once they open the page", () => {
    expect(selfPageField(exchange({ assignment: drawn, revealOpened: { theo: true } }), "theo")).toBe("marigold");
  });

  it("is marigold for a link whose person isn't in the exchange at all", () => {
    expect(selfPageField(exchange({ assignment: drawn, revealOpened: {} }), "nobody")).toBe("marigold");
  });

  it("maps each field to its theme colour", () => {
    // Holiday edition (revert in January): pine and cranberry under Direction C's names.
    expect(THEME_COLOR).toEqual({ marigold: "#1f6b4f", cobalt: "#b23a48" });
  });
});
