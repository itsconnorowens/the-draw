"use server";

import { refresh } from "next/cache";
import { sqlClient } from "@/db/client";
import { resolveLink } from "@/lib/exchange";
import { addExclusion, removeExclusion, removeParticipant } from "@/lib/roster";

export type OrganizeState = { message: string } | null;

const LOCKED = "Names have been drawn, so this can't change now.";

/** The exchange an organizer link opens, or null. Every organizer action is authorized by the link. */
export async function organizerExchangeId(token: string): Promise<string | null> {
  const link = await resolveLink(token);
  return link?.kind === "organizer" ? link.exchangeId : null;
}

export async function addPair(token: string, _prev: OrganizeState, formData: FormData): Promise<OrganizeState> {
  const exchangeId = await organizerExchangeId(token);
  if (!exchangeId) return { message: "This link doesn't work anymore." };
  const a = String(formData.get("a") ?? "");
  const b = String(formData.get("b") ?? "");
  if (!a || !b) return { message: "Pick two people." };
  if (a === b) return { message: "Pick two different people." };
  const result = await addExclusion(sqlClient(), exchangeId, a, b);
  if (result === "drawn") return { message: LOCKED };
  if (result === "missing") return { message: "One of them isn't in this exchange anymore. Reload the page." };
  refresh();
  return null;
}

export async function removePair(token: string, a: string, b: string): Promise<OrganizeState> {
  const exchangeId = await organizerExchangeId(token);
  if (!exchangeId) return { message: "This link doesn't work anymore." };
  const result = await removeExclusion(sqlClient(), exchangeId, a, b);
  if (result === "drawn") return { message: LOCKED };
  refresh();
  return null;
}

/** Remove someone before the draw (Connor's choice, 2026-11-30). */
export async function removePerson(token: string, participantId: string): Promise<OrganizeState> {
  const exchangeId = await organizerExchangeId(token);
  if (!exchangeId) return { message: "This link doesn't work anymore." };
  const result = await removeParticipant(sqlClient(), exchangeId, participantId);
  if (result === "drawn") return { message: LOCKED };
  refresh();
  return null;
}
