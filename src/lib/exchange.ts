import "server-only";
import { asc, eq } from "drizzle-orm";
import type { Budget, DrawMode, Exchange, ParticipantId } from "@/core/contract";
import { db } from "@/db/client";
import { exchanges, exclusions, linkTokens, participants, type HouseRule, type LinkKind } from "@/db/schema";
import { toCoreExchange } from "./core-exchange";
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
  /** When names were drawn, or null. Who drew whom stays in the core's `Exchange`. */
  readonly drawnAt: number | null;
  readonly drawMode: DrawMode | null;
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
  const [people, pairs] = await Promise.all([
    db().select().from(participants).where(eq(participants.exchangeId, exchangeId)).orderBy(asc(participants.seq)),
    db()
      .select({ a: exclusions.a, b: exclusions.b })
      .from(exclusions)
      .where(eq(exclusions.exchangeId, exchangeId))
      .orderBy(asc(exclusions.createdAt)),
  ]);
  const exchange: Exchange = toCoreExchange(row, people, pairs);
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
      drawnAt: row.drawnAt?.getTime() ?? null,
      drawMode: row.drawMode ?? null,
    },
  };
}

export async function loadExchangeByJoinCode(code: string): Promise<Loaded | null> {
  if (!/^[a-z0-9]{10}$/.test(code)) return null;
  const [row] = await db().select({ id: exchanges.id }).from(exchanges).where(eq(exchanges.joinCode, code)).limit(1);
  return row ? loadExchange(row.id) : null;
}
