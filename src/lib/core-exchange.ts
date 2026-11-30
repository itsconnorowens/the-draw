import type { Answers, Assignment, Exchange, Exclusion } from "../core/contract";

/** The exchange row fields the core needs. */
export interface ExchangeRow {
  readonly name: string;
  readonly organizerEmail: string;
  readonly organizerParticipantId: string | null;
  readonly partyAt: Date;
  readonly drawAt: Date;
  readonly budgetMin: number;
  readonly budgetMax: number;
  readonly assignment: Assignment | null;
}

/** The participant row fields the core needs, in join order. */
export interface PersonRow {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly answers: Answers | null;
  readonly firstCompletedAt: Date | null;
  readonly lastNudgedAt: Date | null;
  readonly revealOpenedAt: Date | null;
  readonly stuckAt: Date | null;
}

/** Builds the core's `Exchange` from database rows. The keep check arrives in Wave 3. */
export function toCoreExchange(row: ExchangeRow, people: readonly PersonRow[], exclusions: readonly Exclusion[]): Exchange {
  return {
    name: row.name,
    organizerEmail: row.organizerEmail,
    organizerParticipantId: row.organizerParticipantId,
    partyAt: row.partyAt.getTime(),
    drawAt: row.drawAt.getTime(),
    budget: { min: row.budgetMin, max: row.budgetMax },
    participants: people.map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      answers: p.answers ?? null,
      firstCompletedAt: p.firstCompletedAt?.getTime() ?? null,
      lastNudgedAt: p.lastNudgedAt?.getTime() ?? null,
    })),
    exclusions: exclusions.map((e) => ({ a: e.a, b: e.b })),
    assignment: row.assignment ?? null,
    revealOpened: Object.fromEntries(people.map((p) => [p.id, p.revealOpenedAt !== null])),
    stuck: Object.fromEntries(people.map((p) => [p.id, p.stuckAt !== null])),
    keepCheck: {},
  };
}
