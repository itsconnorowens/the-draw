"use server";

import { eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { participantView, recordCompletion } from "@/core";
import { db } from "@/db/client";
import { participants, type LinkKind } from "@/db/schema";
import { answersFromForm, enoughPrompts } from "@/lib/answers";
import { loadExchange, resolveLink } from "@/lib/exchange";
import { QUESTIONNAIRE_COPY } from "../../../content/prompts";

export type SaveState = { ok: boolean; message: string; at: number } | null;

const fail = (message: string): SaveState => ({ ok: false, message, at: Date.now() });

/**
 * Saves a person's answers. The link token authorizes it: a participant link saves its own person, an
 * organizer link saves the organizer's own row when they take part.
 */
export async function saveAnswers(
  credential: { kind: LinkKind; token: string },
  _prev: SaveState,
  formData: FormData,
): Promise<SaveState> {
  const link = await resolveLink(credential.token);
  if (!link || link.kind !== credential.kind) return fail("This link doesn't work anymore.");
  const loaded = await loadExchange(link.exchangeId);
  if (!loaded) return fail("This exchange no longer exists.");
  const participantId = link.kind === "participant" ? link.participantId : loaded.settings.organizerParticipantId;
  const view = participantId ? participantView(loaded.exchange, participantId) : null;
  if (!participantId || !view) return fail("This link doesn't work anymore.");
  if (!view.canEdit) return fail("Names have been drawn, so answers are locked.");

  const answers = answersFromForm(formData, { funnyTap: loaded.settings.houseRule === "each-person-says" });
  // The page checks this before it saves; this is the rule itself. Nothing is written, so nothing is lost.
  if (!enoughPrompts(answers)) return fail(QUESTIONNAIRE_COPY.promptsShort);

  const previous = loaded.exchange.participants.find((p) => p.id === participantId)?.firstCompletedAt ?? null;
  const firstCompletedAt = recordCompletion({ previous, answers, now: Date.now() });
  await db()
    .update(participants)
    .set({
      answers,
      // The core decides; coalesce makes "never overwritten" hold even if two saves race.
      firstCompletedAt: sql`coalesce(${participants.firstCompletedAt}, ${firstCompletedAt === null ? null : new Date(firstCompletedAt).toISOString()}::timestamptz)`,
    })
    .where(eq(participants.id, participantId));

  refresh();
  // The page swaps to the "all set" screen on success, so this message is only a fallback.
  return { ok: true, message: "Saved. Your giver has some clues now.", at: Date.now() };
}
