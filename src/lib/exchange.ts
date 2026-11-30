import "server-only";
import { asc, eq } from "drizzle-orm";
import type { Budget, Exchange, ParticipantId } from "@/core/contract";
import { db } from "@/db/client";
import { exchanges, linkTokens, participants, type HouseRule, type LinkKind } from "@/db/schema";
import { hashToken, newToken } from "./tokens";

/** The exchange's own settings that are not about any person, so pages may use them directly. */
export interface ExchangeSettings {
  readonly id: string;
  readonly name: string;
  readonly partyAt: number;
  readonly drawAt: number;
  readonly budget: Budget;
  readonly organizerParticipantId: ParticipantId | null;
  readonly joinCode: string;
  readonly timeZone: string;
  readonly houseRule: HouseRule;
  readonly receiptAsk: boolean;
}

export interface Loaded {
  /** The core's model of the exchange. Pages read people only through the core's views of it. */
  readonly exchange: Exchange;
  readonly settings: ExchangeSettings;
}

export interface ResolvedLink {
  readonly kind: LinkKind;
  readonly exchangeId: string;
  readonly participantId: ParticipantId | null;
}

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

/** Whom a private link opens, or null for anything that isn't a live link. */
export async function resolveLink(token: string): Promise<ResolvedLink | null> {
  if (!TOKEN_SHAPE.test(token)) return null;
  const [row] = await db().select().from(linkTokens).where(eq(linkTokens.tokenHash, hashToken(token))).limit(1);
  return row ? { kind: row.kind, exchangeId: row.exchangeId, participantId: row.participantId } : null;
}

/** Creates a new private link and returns its token. Only the hash is stored. */
export async function mintLink(kind: LinkKind, exchangeId: string, participantId: string | null): Promise<string> {
  const token = newToken();
  await db().insert(linkTokens).values({ tokenHash: hashToken(token), kind, exchangeId, participantId });
  return token;
}

export async function loadExchange(exchangeId: string): Promise<Loaded | null> {
  const [row] = await db().select().from(exchanges).where(eq(exchanges.id, exchangeId)).limit(1);
  if (!row) return null;
  const people = await db()
    .select()
    .from(participants)
    .where(eq(participants.exchangeId, exchangeId))
    .orderBy(asc(participants.seq));
  const exchange: Exchange = {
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
    // The draw, the reveal and the keep check arrive in Waves 2 and 3.
    exclusions: [],
    assignment: null,
    revealOpened: {},
    stuck: {},
    keepCheck: {},
  };
  return {
    exchange,
    settings: {
      id: row.id,
      name: exchange.name,
      partyAt: exchange.partyAt,
      drawAt: exchange.drawAt,
      budget: exchange.budget,
      organizerParticipantId: exchange.organizerParticipantId,
      joinCode: row.joinCode,
      timeZone: row.timeZone,
      houseRule: row.houseRule,
      receiptAsk: row.receiptAsk,
    },
  };
}

export async function loadExchangeByJoinCode(code: string): Promise<Loaded | null> {
  if (!/^[a-z0-9]{10}$/.test(code)) return null;
  const [row] = await db().select({ id: exchanges.id }).from(exchanges).where(eq(exchanges.joinCode, code)).limit(1);
  return row ? loadExchange(row.id) : null;
}
