"use server";

import { refresh } from "next/cache";
import { sqlClient } from "@/db/client";
import type { LinkKind } from "@/db/schema";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { openReveal, recordStuck } from "@/lib/giving";

export type GiverState = { error: string } | null;

/** Whose page a link opens: a participant link its own person, an organizer link the organizer's own row. */
async function self(credential: { kind: LinkKind; token: string }) {
  const link = await resolveLink(credential.token);
  if (!link || link.kind !== credential.kind) return null;
  if (link.kind === "participant") return link.participantId ? { exchangeId: link.exchangeId, participantId: link.participantId } : null;
  const loaded = await loadExchange(link.exchangeId);
  const own = loaded?.settings.organizerParticipantId;
  return own ? { exchangeId: link.exchangeId, participantId: own } : null;
}

/** "Show me who I drew": the tap that counts as opened (Connor's choice, 2026-11-30). */
export async function reveal(credential: { kind: LinkKind; token: string }): Promise<GiverState> {
  const who = await self(credential);
  if (!who) return { error: "This link doesn't work anymore." };
  if (!(await openReveal(sqlClient(), who.exchangeId, who.participantId))) return { error: "Names haven't been drawn yet." };
  refresh();
  return null;
}

/** "I'm stuck": logged every time; the page then shows the hidden wish (SPEC.md rule 14). */
export async function stuck(credential: { kind: LinkKind; token: string }): Promise<GiverState> {
  const who = await self(credential);
  if (!who) return { error: "This link doesn't work anymore." };
  if (!(await recordStuck(sqlClient(), who.exchangeId, who.participantId))) return { error: "Open your draw first." };
  refresh();
  return null;
}
