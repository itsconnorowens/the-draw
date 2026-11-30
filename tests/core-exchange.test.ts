import { describe, expect, it } from "vitest";
import { toCoreExchange } from "../src/lib/core-exchange";

const at = (iso: string) => new Date(iso);

const row = {
  name: "Swap",
  organizerEmail: "o@example.test",
  organizerParticipantId: "p1",
  partyAt: at("2026-12-20T03:00:00Z"),
  drawAt: at("2026-12-12T03:00:00Z"),
  budgetMin: 20,
  budgetMax: 40,
  assignment: null as Record<string, string> | null,
};

const person = (id: string, extra: Partial<Parameters<typeof toCoreExchange>[1][number]> = {}) => ({
  id,
  name: id.toUpperCase(),
  email: `${id}@example.test`,
  answers: null,
  firstCompletedAt: null,
  lastNudgedAt: null,
  revealOpenedAt: null,
  stuckAt: null,
  ...extra,
});

describe("toCoreExchange", () => {
  it("maps a fresh exchange with no draw", () => {
    const ex = toCoreExchange(row, [person("p1"), person("p2")], []);
    expect(ex.assignment).toBeNull();
    expect(ex.exclusions).toEqual([]);
    expect(ex.revealOpened).toEqual({ p1: false, p2: false });
    expect(ex.stuck).toEqual({ p1: false, p2: false });
    expect(ex.participants.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(ex.budget).toEqual({ min: 20, max: 40 });
    expect(ex.partyAt).toBe(Date.parse("2026-12-20T03:00:00Z"));
  });

  it("carries the draw, the exclusions, opened and stuck flags", () => {
    const ex = toCoreExchange(
      { ...row, assignment: { p1: "p2", p2: "p3", p3: "p1" } },
      [person("p1", { revealOpenedAt: at("2026-12-12T04:00:00Z") }), person("p2", { stuckAt: at("2026-12-13T00:00:00Z") }), person("p3")],
      [{ a: "p1", b: "p3" }],
    );
    expect(ex.assignment).toEqual({ p1: "p2", p2: "p3", p3: "p1" });
    expect(ex.exclusions).toEqual([{ a: "p1", b: "p3" }]);
    expect(ex.revealOpened).toEqual({ p1: true, p2: false, p3: false });
    expect(ex.stuck).toEqual({ p1: false, p2: true, p3: false });
  });
});
