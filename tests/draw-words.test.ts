import { describe, expect, it } from "vitest";
import type { Exchange } from "../src/core/contract";
import { drawProblem, feasibility } from "../src/lib/draw-words";

const names = { p1: "Ana", p2: "Bo", p3: "Cy" };

describe("drawProblem", () => {
  it("says how many people are missing", () => {
    expect(drawProblem({ kind: "too-few-participants", minimum: 3, actual: 2 }, names)).toBe(
      "You need at least 3 people to draw names. 2 have joined so far.",
    );
    expect(drawProblem({ kind: "too-few-participants", minimum: 3, actual: 1 }, names)).toBe(
      "You need at least 3 people to draw names. 1 has joined so far.",
    );
  });

  it("names the person who can't draw anyone", () => {
    expect(drawProblem({ kind: "no-possible-recipient", participant: "p2" }, names)).toBe(
      "Bo can't draw anyone: they're marked as unable to draw everyone else. Remove one of Bo's pairs.",
    );
  });

  it("explains the two impossible cases", () => {
    expect(drawProblem({ kind: "mutual-pairs-impossible" }, names)).toBe(
      "Pairs can't work with these rules, but a one-way draw can.",
    );
    expect(drawProblem({ kind: "impossible" }, names)).toBe(
      "No draw works with these rules. Remove a pair and it may.",
    );
  });

  it("asks for a reload when the list is out of date", () => {
    expect(drawProblem({ kind: "unknown-participant", participant: "gone" }, names)).toBe(
      "Something changed on this page. Reload it and try again.",
    );
    expect(drawProblem({ kind: "duplicate-participant", participant: "p1" }, names)).toBe(
      "Something changed on this page. Reload it and try again.",
    );
  });
});

const exchange = (ids: string[], exclusions: Exchange["exclusions"] = []): Exchange => ({
  name: "x",
  organizerEmail: "o@example.test",
  organizerParticipantId: null,
  partyAt: 0,
  drawAt: 0,
  budget: { min: 1, max: 2 },
  participants: ids.map((id) => ({ id, name: id, email: `${id}@x.test`, answers: null, firstCompletedAt: null, lastNudgedAt: null })),
  exclusions,
  assignment: null,
  revealOpened: {},
  stuck: {},
  keepCheck: {},
});

describe("feasibility", () => {
  it("is null for both modes when a draw works", () => {
    expect(feasibility(exchange(["p1", "p2", "p3", "p4"]))).toEqual({ "one-way": null, "mutual-pairs": null });
  });

  it("gives the reason when no draw works", () => {
    const result = feasibility(exchange(["p1", "p2", "p3"], [{ a: "p1", b: "p2" }, { a: "p1", b: "p3" }]));
    expect(result["one-way"]).toBe(
      "p1 can't draw anyone: they're marked as unable to draw everyone else. Remove one of p1's pairs.",
    );
  });

  it("counts people when too few have joined", () => {
    expect(feasibility(exchange(["p1", "p2"]))["one-way"]).toBe(
      "You need at least 3 people to draw names. 2 have joined so far.",
    );
  });
});
