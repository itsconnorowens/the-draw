/** Exchanges for the part-one tests. FROZEN: see SPEC.md. */
import fc from "fast-check";
import type {
  Answers,
  Assignment,
  Exchange,
  KeepAnswer,
  OrganizeAnswer,
  Participant,
  TapChoice,
} from "../contract";
import { ids } from "./arbitraries";
import { allValidAssignments } from "./reference";

export const DAY = 86_400_000;
export const PARTY_AT = Date.UTC(2026, 11, 21, 2, 0, 0);
export const DRAW_AT = PARTY_AT - 10 * DAY;

const TAP_IDS = ["t0", "t1", "t2", "t3", "t4"];
const PROMPT_IDS = ["q0", "q1"];

export interface AnswerShape {
  readonly taps: TapChoice[];
  readonly prompts: boolean[];
  readonly pleaseNo: boolean;
  readonly wish: boolean;
}

export const arbAnswerShape: fc.Arbitrary<AnswerShape> = fc.record({
  taps: fc.array(fc.constantFrom<TapChoice>("a", "b", "not-sure"), { maxLength: 5 }),
  prompts: fc.array(fc.boolean(), { maxLength: 2 }),
  pleaseNo: fc.boolean(),
  wish: fc.boolean(),
});

/** Answers whose every text carries `${tag}-${id}-`, so a leak can be found by searching for it. */
export function answersFor(id: string, tag: string, shape: AnswerShape): Answers {
  const taps: Record<string, TapChoice> = {};
  shape.taps.forEach((choice, i) => {
    taps[TAP_IDS[i]] = choice;
  });
  return {
    taps,
    prompts: shape.prompts.map((filled, i) => ({
      promptId: PROMPT_IDS[i],
      text: filled ? `${tag}-${id}-prompt-${i}` : "   ",
    })),
    pleaseNo: shape.pleaseNo ? `${tag}-${id}-no` : "",
    oneWish: shape.wish ? `${tag}-${id}-wish` : "",
  };
}

/** The test's own statement of SPEC.md rule 11. */
export function completeRef(answers: Answers | null): boolean {
  return answers !== null && answers.prompts.some((p) => p.text.trim() !== "");
}

/** The test's own statement of SPEC.md rule 14's `hasOneWish`. */
export function wishRef(answers: Answers | null): boolean {
  return answers !== null && answers.oneWish.trim() !== "";
}

export function flagsFor(people: readonly string[], values: readonly boolean[]): Record<string, boolean> {
  return Object.fromEntries(people.map((id, i) => [id, values[i % values.length] ?? false]));
}

export interface ExchangeCase {
  readonly exchange: Exchange;
  readonly ids: readonly string[];
  /** Every valid one-way assignment for these people. */
  readonly valid: readonly Assignment[];
}

export const arbExchangeCase: fc.Arbitrary<ExchangeCase> = fc
  .integer({ min: 3, max: 6 })
  .chain((n) => {
    const people = ids(n);
    const valid = allValidAssignments({
      participants: people,
      exclusions: [],
      mode: "one-way",
      seed: "",
    });
    const many = <T>(arb: fc.Arbitrary<T>) => fc.array(arb, { minLength: n, maxLength: n });
    return fc
      .record({
        drawnIndex: fc.option(fc.nat({ max: valid.length - 1 }), { nil: null }),
        shapes: many(fc.option(arbAnswerShape, { nil: null })),
        stuck: many(fc.boolean()),
        opened: many(fc.boolean()),
        keep: many(
          fc.option(fc.constantFrom<KeepAnswer>("yes", "regifting", "not-sure"), { nil: null }),
        ),
        organize: many(
          fc.option(fc.constantFrom<OrganizeAnswer>("yes", "maybe", "no"), { nil: null }),
        ),
        nudged: many(fc.option(fc.integer({ min: 0, max: 20 * DAY }), { nil: null })),
        organizerIndex: fc.option(fc.nat({ max: n - 1 }), { nil: null }),
        budgetMin: fc.integer({ min: 0, max: 50 }),
        budgetSpread: fc.integer({ min: 0, max: 50 }),
      })
      .map((r): ExchangeCase => {
        const participants: Participant[] = people.map((id, i) => {
          const shape = r.shapes[i];
          const answers = shape ? answersFor(id, "secret", shape) : null;
          const nudged = r.nudged[i];
          return {
            id,
            name: `name-${id}`,
            email: `${id}@example.test`,
            answers,
            firstCompletedAt: completeRef(answers) ? DRAW_AT - 3 * DAY : null,
            lastNudgedAt: nudged === null ? null : DRAW_AT - 20 * DAY + nudged,
          };
        });
        const assignment = r.drawnIndex === null ? null : valid[r.drawnIndex];
        const exchange: Exchange = {
          name: "Test exchange",
          organizerEmail: "organizer@example.test",
          organizerParticipantId: r.organizerIndex === null ? null : people[r.organizerIndex],
          partyAt: PARTY_AT,
          drawAt: DRAW_AT,
          budget: { min: r.budgetMin, max: r.budgetMin + r.budgetSpread },
          participants,
          exclusions: [],
          assignment,
          revealOpened: assignment ? flagsFor(people, r.opened) : {},
          stuck: assignment ? flagsFor(people, r.stuck) : {},
          keepCheck: Object.fromEntries(
            people.map((id, i) => [id, { keep: r.keep[i], organize: r.organize[i] }]),
          ),
        };
        return { exchange, ids: people, valid };
      });
  });

/** A small fixed exchange for example-based tests. */
export function makeExchange(overrides: Partial<Exchange> = {}): Exchange {
  const people = ids(4);
  return {
    name: "Fixed exchange",
    organizerEmail: "organizer@example.test",
    organizerParticipantId: null,
    partyAt: PARTY_AT,
    drawAt: DRAW_AT,
    budget: { min: 20, max: 40 },
    participants: people.map((id) => ({
      id,
      name: `name-${id}`,
      email: `${id}@example.test`,
      answers: null,
      firstCompletedAt: null,
      lastNudgedAt: null,
    })),
    exclusions: [],
    assignment: null,
    revealOpened: {},
    stuck: {},
    keepCheck: {},
    ...overrides,
  };
}
