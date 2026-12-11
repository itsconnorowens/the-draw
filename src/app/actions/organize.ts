"use server";

import { refresh } from "next/cache";
import { canDraw, canRedraw, draw } from "@/core";
import type { DrawMode } from "@/core/contract";
import { sqlClient } from "@/db/client";
import { commitDraw, commitRedraw, type DrawToStore } from "@/lib/drawing";
import { drawProblem } from "@/lib/draw-words";
import { loadExchange, resolveLink, type Loaded } from "@/lib/exchange";
import { sendReminders } from "@/lib/reminder-send";
import { unreminded } from "@/lib/reminders";
import { sendReveals } from "@/lib/reveals";
import { addExclusion, removeExclusion, removeParticipant } from "@/lib/roster";
import { newToken } from "@/lib/tokens";

/** `drawn`: names were drawn by this call, even if some reveal emails didn't go (the funnel counts it). */
export type OrganizeState = { message: string; drawn?: true } | null;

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

/** The core's draw over the exchange as loaded, with a fresh random seed. */
function computeDraw(
  loaded: Loaded,
  mode: DrawMode,
  now: number,
): { ok: false; problem: string } | { ok: true; store: DrawToStore } {
  const seed = newToken();
  const participantIds = loaded.exchange.participants.map((p) => p.id);
  const result = draw({ participants: participantIds, exclusions: loaded.exchange.exclusions, mode, seed });
  if (!result.ok) {
    const names = Object.fromEntries(loaded.exchange.participants.map((p) => [p.id, p.name]));
    return { ok: false, problem: drawProblem(result.failure, names) };
  }
  return {
    ok: true,
    store: { participantIds, exclusions: loaded.exchange.exclusions, mode, seed, assignment: result.assignment, drawnAt: now },
  };
}

const CHANGED = "Someone joined or left, or a pair changed, while you were drawing. Check the list and try again.";

function sentMessage({ sent, notSent }: { sent: number; notSent: number }): string | null {
  if (notSent === 0) return null;
  return `${sent === 1 ? "1 email went" : `${sent} emails went`}, but ${notSent === 1 ? "1 didn't" : `${notSent} didn't`}. Try again later with the button below.`;
}

/** Draws names, stores the draw and its seed, and emails everyone "Your draw is ready". */
export async function drawNames(token: string, _prev: OrganizeState, formData: FormData): Promise<OrganizeState> {
  const exchangeId = await organizerExchangeId(token);
  const loaded = exchangeId ? await loadExchange(exchangeId) : null;
  if (!loaded) return { message: "This link doesn't work anymore." };
  const now = Date.now();
  if (!canDraw({ now, partyAt: loaded.exchange.partyAt, drawn: loaded.exchange.assignment !== null })) {
    return { message: loaded.exchange.assignment ? "Names are already drawn." : "The party has started, so it's too late to draw names." };
  }
  const mode: DrawMode = formData.get("mode") === "mutual-pairs" ? "mutual-pairs" : "one-way";
  const computed = computeDraw(loaded, mode, now);
  if (!computed.ok) return { message: computed.problem };
  const committed = await commitDraw(sqlClient(), loaded.settings.id, computed.store);
  if (committed === "drawn") return { message: "Names are already drawn." };
  if (committed === "changed") return { message: CHANGED };
  const outcome = await sendReveals(loaded.settings, now);
  refresh();
  return outcome.notSent > 0 ? { message: sentMessage(outcome) ?? "", drawn: true } : null;
}

/** Draws again, with a new seed and the same mode, while nobody has opened their reveal. No emails. */
export async function redraw(token: string): Promise<OrganizeState> {
  const exchangeId = await organizerExchangeId(token);
  const loaded = exchangeId ? await loadExchange(exchangeId) : null;
  if (!loaded) return { message: "This link doesn't work anymore." };
  if (!canRedraw(loaded.exchange)) return { message: "Someone has opened their draw, so it can't be redrawn now." };
  const computed = computeDraw(loaded, loaded.settings.drawMode ?? "one-way", loaded.settings.drawnAt ?? Date.now());
  if (!computed.ok) return { message: computed.problem };
  const committed = await commitRedraw(sqlClient(), loaded.settings.id, computed.store);
  if (committed === "locked") return { message: "Someone has opened their draw, so it can't be redrawn now." };
  if (committed === "changed") return { message: CHANGED };
  refresh();
  return null;
}

/** Sends the "Your draw is ready" emails that didn't go the first time. */
export async function resendReveals(token: string): Promise<OrganizeState> {
  const exchangeId = await organizerExchangeId(token);
  const loaded = exchangeId ? await loadExchange(exchangeId) : null;
  if (!loaded) return { message: "This link doesn't work anymore." };
  if (loaded.settings.drawnAt === null) return { message: "Names haven't been drawn yet." };
  const outcome = await sendReveals(loaded.settings, loaded.settings.drawnAt);
  refresh();
  return outcome.notSent > 0 ? { message: sentMessage(outcome) ?? "" } : null;
}

/** "Send the reminder now": everyone not yet reminded gets it today instead of at `reminderAt`. */
export async function sendReminderNow(token: string): Promise<OrganizeState> {
  const exchangeId = await organizerExchangeId(token);
  const loaded = exchangeId ? await loadExchange(exchangeId) : null;
  if (!loaded) return { message: "This link doesn't work anymore." };
  if (loaded.settings.drawnAt === null) return { message: "Names haven't been drawn yet." };
  if (Date.now() >= loaded.settings.partyAt) return { message: "The party has started." };
  const outcome = await sendReminders(loaded, await unreminded(sqlClient(), loaded.settings.id));
  refresh();
  return outcome.notSent > 0 ? { message: sentMessage(outcome) ?? "" } : null;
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
