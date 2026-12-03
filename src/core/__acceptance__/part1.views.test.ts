/** SPEC.md rules 13-19: what each person may see. FROZEN. */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type {
  Answers,
  Count,
  Exchange,
  KeepAnswer,
  KeepTotals,
  OrganizeAnswer,
  Participant,
} from "../contract";
import { giverView, keepTotals, organizerView, participantView } from "../index";
import {
  answersFor,
  arbAnswerShape,
  arbExchangeCase,
  completeRef,
  DAY,
  flagsFor,
  makeExchange,
  PARTY_AT,
  wishRef,
} from "./fixtures";

const CLOSE_AT = PARTY_AT + 6 * DAY;
const arbNow = fc.integer({ min: PARTY_AT - 40 * DAY, max: PARTY_AT + 20 * DAY });
const arbBeforeClose = fc.integer({ min: PARTY_AT - 40 * DAY, max: CLOSE_AT - 1 });
const arbAfterClose = fc.integer({ min: CLOSE_AT, max: CLOSE_AT + 30 * DAY });
const arbAltShapes = fc.array(fc.option(arbAnswerShape, { nil: null }), {
  minLength: 6,
  maxLength: 6,
});
const arbFlags = fc.array(fc.boolean(), { minLength: 6, maxLength: 6 });

/** Rewrite every text and tap while keeping whether each person has answered (rule 11). */
function rewriteKeepingCompletion(answers: Answers): Answers {
  const taps: Record<string, Answers["taps"][string]> = {};
  for (const [id, choice] of Object.entries(answers.taps)) {
    taps[id] = choice === "a" ? "b" : choice === "b" ? "not-sure" : "a";
  }
  return {
    taps,
    prompts: answers.prompts.map((p) => ({
      promptId: p.promptId,
      text: p.text.trim() === "" ? p.text : `rewritten ${p.text.length}`,
    })),
    pleaseNo: answers.pleaseNo === "" ? "" : "rewritten no",
    oneWish: answers.oneWish === "" ? "rewritten wish" : "",
  };
}

/** New wish text that is blank exactly when the old text was (SPEC.md rules 14-15). */
function changedWish(wish: string): string {
  if (wish.trim() !== "") return "a changed wish";
  return wish === "" ? "   " : "";
}

function totalsRef(exchange: Exchange): KeepTotals {
  const keep: Record<KeepAnswer, number> = { yes: 0, regifting: 0, "not-sure": 0 };
  const organize: Record<OrganizeAnswer, number> = { yes: 0, maybe: 0, no: 0 };
  let responded = 0;
  for (const p of exchange.participants) {
    const entry = exchange.keepCheck[p.id];
    if (!entry) continue;
    if (entry.keep !== null) {
      keep[entry.keep] += 1;
      responded += 1;
    }
    if (entry.organize !== null) organize[entry.organize] += 1;
  }
  const hide = (n: number): Count => (n < 2 ? "fewer-than-2" : n);
  return {
    responded: hide(responded),
    keep: { yes: hide(keep.yes), regifting: hide(keep.regifting), "not-sure": hide(keep["not-sure"]) },
    organize: { yes: hide(organize.yes), maybe: hide(organize.maybe), no: hide(organize.no) },
  };
}

describe("giverView (SPEC rules 13-15)", () => {
  it("is null before the draw and for someone not in the exchange", () => {
    fc.assert(
      fc.property(arbExchangeCase, (c) => {
        if (c.exchange.assignment === null) {
          for (const id of c.ids) expect(giverView(c.exchange, id)).toBeNull();
        }
        expect(giverView(c.exchange, "nobody")).toBeNull();
      }),
    );
  });

  it("shows the recipient's clues and nothing hidden", () => {
    fc.assert(
      fc.property(arbExchangeCase, (c) => {
        const a = c.exchange.assignment;
        if (a === null) return;
        for (const v of c.ids) {
          const r = c.exchange.participants.find((p) => p.id === a[v]) as Participant;
          const view = giverView(c.exchange, v);
          expect(view).not.toBeNull();
          if (view === null) return;
          expect(view.exchangeName).toBe(c.exchange.name);
          expect(view.partyAt).toBe(c.exchange.partyAt);
          expect(view.budget).toEqual(c.exchange.budget);
          expect(view.recipientName).toBe(r.name);
          expect(view.recipientAnswered).toBe(completeRef(r.answers));
          expect(view.prompts).toEqual(
            r.answers ? r.answers.prompts.filter((p) => p.text.trim() !== "") : [],
          );
          expect(view.taps).toEqual(
            r.answers
              ? Object.fromEntries(
                  Object.entries(r.answers.taps).filter(([, choice]) => choice !== "not-sure"),
                )
              : {},
          );
          expect(view.pleaseNo).toBe(r.answers ? r.answers.pleaseNo : "");
          expect(view.hasOneWish).toBe(wishRef(r.answers));
          expect(view.oneWish).toBe(
            c.exchange.stuck[v] ? (r.answers ? r.answers.oneWish : "") : null,
          );
          const text = JSON.stringify(view);
          for (const p of c.exchange.participants) {
            if (p.id !== r.id) expect(text).not.toContain(`secret-${p.id}-`);
          }
          if (!c.exchange.stuck[v]) expect(text).not.toContain(`secret-${r.id}-wish`);
        }
      }),
    );
  });

  it("depends on nothing but the viewer's own recipient", () => {
    fc.assert(
      fc.property(arbExchangeCase, arbAltShapes, fc.nat(), arbFlags, (c, alt, pick, flags) => {
        const a = c.exchange.assignment;
        if (a === null) return;
        for (const v of c.ids) {
          const r = a[v];
          const sameRecipient = c.valid.filter((x) => x[v] === r);
          const stuckV = c.exchange.stuck[v] ?? false;
          const changed: Exchange = {
            ...c.exchange,
            participants: c.exchange.participants.map((p, i) => {
              if (p.id === r) {
                if (stuckV || p.answers === null) return p;
                return { ...p, answers: { ...p.answers, oneWish: changedWish(p.answers.oneWish) } };
              }
              const shape = alt[i];
              return {
                ...p,
                name: `renamed-${p.id}`,
                email: `${p.id}@elsewhere.test`,
                answers: shape ? answersFor(p.id, "other", shape) : null,
                firstCompletedAt: null,
                lastNudgedAt: 12345,
              };
            }),
            assignment: sameRecipient[pick % sameRecipient.length],
            stuck: { ...flagsFor(c.ids, flags), [v]: stuckV },
            revealOpened: flagsFor(
              c.ids,
              flags.map((x) => !x),
            ),
            keepCheck: {},
          };
          expect(giverView(changed, v)).toEqual(giverView(c.exchange, v));
        }
      }),
    );
  });

  it("says whether the recipient left a wish, before and after \"I'm stuck\"", () => {
    const answers = (oneWish: string, prompted = true): Answers => ({
      taps: {},
      prompts: prompted ? [{ promptId: "q0", text: "a farmers' market" }] : [],
      pleaseNo: "",
      oneWish,
    });
    const cases: [Answers | null, boolean][] = [
      [null, false],
      [answers(""), false],
      [answers("   "), false],
      [answers("x"), true],
      // Whatever their prompt answers (rule 14).
      [answers("x", false), true],
    ];
    for (const [recipientAnswers, expected] of cases) {
      for (const stuck of [false, true]) {
        const base = makeExchange({
          assignment: { p0: "p1", p1: "p2", p2: "p3", p3: "p0" },
          stuck: { p0: stuck },
        });
        const exchange: Exchange = {
          ...base,
          participants: base.participants.map((p) =>
            p.id === "p1" ? { ...p, answers: recipientAnswers } : p,
          ),
        };
        const view = giverView(exchange, "p0");
        expect(view?.hasOneWish).toBe(expected);
        expect(view?.oneWish).toBe(stuck ? (recipientAnswers ? recipientAnswers.oneWish : "") : null);
      }
    }
  });
});

describe("organizerView (SPEC rules 16-17)", () => {
  it("reports each person's status in join order", () => {
    fc.assert(
      fc.property(arbExchangeCase, arbNow, (c, now) => {
        const view = organizerView(c.exchange, now);
        const answered = c.exchange.participants.filter((p) => completeRef(p.answers)).length;
        const drawn = c.exchange.assignment !== null;
        expect(view.exchangeName).toBe(c.exchange.name);
        expect(view.partyAt).toBe(c.exchange.partyAt);
        expect(view.drawAt).toBe(c.exchange.drawAt);
        expect(view.budget).toEqual(c.exchange.budget);
        expect(view.drawn).toBe(drawn);
        expect(view.canRedraw).toBe(
          drawn && !Object.values(c.exchange.revealOpened).some(Boolean),
        );
        expect(view.counts).toEqual({
          joined: c.exchange.participants.length,
          answered,
          waiting: c.exchange.participants.length - answered,
        });
        expect(view.people).toEqual(
          c.exchange.participants.map((p) => ({
            id: p.id,
            name: p.name,
            email: p.email,
            answered: completeRef(p.answers),
            firstCompletedAt: p.firstCompletedAt,
            lastNudgedAt: p.lastNudgedAt,
            canNudge: p.lastNudgedAt === null || now - p.lastNudgedAt >= DAY,
          })),
        );
        expect(view.keepTotals).toEqual(keepTotals(c.exchange, now));
        expect(JSON.stringify(view)).not.toContain("secret-");
      }),
    );
  });

  it("never changes with the draw, answer text, stuck flags or open keep checks", () => {
    fc.assert(
      fc.property(arbExchangeCase, fc.nat(), arbFlags, arbBeforeClose, (c, pick, flags, now) => {
        const drawn = c.exchange.assignment !== null;
        const changed: Exchange = {
          ...c.exchange,
          assignment: drawn ? c.valid[pick % c.valid.length] : null,
          participants: c.exchange.participants.map((p) => ({
            ...p,
            answers: p.answers ? rewriteKeepingCompletion(p.answers) : null,
          })),
          stuck: drawn ? flagsFor(c.ids, flags) : {},
          keepCheck: Object.fromEntries(
            c.ids.map((id, i) => [
              id,
              { keep: flags[i] ? "yes" : "regifting", organize: flags[i] ? "no" : "maybe" },
            ]),
          ),
        };
        expect(organizerView(changed, now)).toEqual(organizerView(c.exchange, now));
      }),
    );
  });
});

describe("keepTotals (SPEC rule 18)", () => {
  it("is null until the keep check closes", () => {
    fc.assert(
      fc.property(arbExchangeCase, arbBeforeClose, (c, now) => {
        expect(keepTotals(c.exchange, now)).toBeNull();
      }),
    );
  });

  it("counts answers and hides any count under 2", () => {
    const exchange = makeExchange({
      participants: ["p0", "p1", "p2", "p3", "p4", "p5"].map((id) => ({
        id,
        name: id,
        email: `${id}@example.test`,
        answers: null,
        firstCompletedAt: null,
        lastNudgedAt: null,
      })),
      keepCheck: {
        p0: { keep: "yes", organize: "yes" },
        p1: { keep: "yes", organize: "yes" },
        p2: { keep: "yes", organize: "maybe" },
        p3: { keep: "regifting", organize: "maybe" },
        p4: { keep: null, organize: "no" },
      },
    });
    expect(keepTotals(exchange, CLOSE_AT)).toEqual({
      responded: 4,
      keep: { yes: 3, regifting: "fewer-than-2", "not-sure": "fewer-than-2" },
      organize: { yes: 2, maybe: 2, no: "fewer-than-2" },
    });
  });

  it("matches the rule after the close, whoever gave which answer", () => {
    fc.assert(
      fc.property(arbExchangeCase, arbAfterClose, fc.nat(), (c, now, shift) => {
        expect(keepTotals(c.exchange, now)).toEqual(totalsRef(c.exchange));
        const rotated: Exchange = {
          ...c.exchange,
          keepCheck: Object.fromEntries(
            c.ids.map((id, i) => [
              id,
              c.exchange.keepCheck[c.ids[(i + shift) % c.ids.length]],
            ]),
          ),
        };
        expect(organizerView(rotated, now)).toEqual(organizerView(c.exchange, now));
      }),
    );
  });
});

describe("participantView (SPEC rule 19)", () => {
  it("shows the viewer their own answers and status", () => {
    fc.assert(
      fc.property(arbExchangeCase, (c) => {
        expect(participantView(c.exchange, "nobody")).toBeNull();
        const drawn = c.exchange.assignment !== null;
        for (const p of c.exchange.participants) {
          expect(participantView(c.exchange, p.id)).toEqual({
            name: p.name,
            email: p.email,
            answers: p.answers,
            answered: completeRef(p.answers),
            drawn,
            canEdit: !drawn,
          });
        }
      }),
    );
  });

  it("depends on nothing about anyone else or the draw", () => {
    fc.assert(
      fc.property(arbExchangeCase, arbAltShapes, fc.nat(), arbFlags, (c, alt, pick, flags) => {
        const drawn = c.exchange.assignment !== null;
        for (const v of c.ids) {
          const changed: Exchange = {
            ...c.exchange,
            participants: c.exchange.participants.map((p, i) => {
              if (p.id === v) return p;
              const shape = alt[i];
              return {
                ...p,
                name: `renamed-${p.id}`,
                answers: shape ? answersFor(p.id, "other", shape) : null,
              };
            }),
            assignment: drawn ? c.valid[pick % c.valid.length] : null,
            stuck: drawn ? flagsFor(c.ids, flags) : {},
            revealOpened: drawn ? flagsFor(c.ids, flags) : {},
            keepCheck: {},
          };
          expect(participantView(changed, v)).toEqual(participantView(c.exchange, v));
        }
      }),
    );
  });
});
