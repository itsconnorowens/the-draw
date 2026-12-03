"use server";

import { redirect } from "next/navigation";
import { validateBudget, validateSchedule } from "@/core";
import type { BudgetProblem, ScheduleProblem } from "@/core/contract";
import { db } from "@/db/client";
import { exchanges, linkTokens, participants, type HouseRule } from "@/db/schema";
import { organizerLinksEmail } from "@/emails/templates";
import { sendEmail } from "@/lib/email";
import { HOUSE_RULES } from "@/lib/labels";
import { parseRef } from "@/lib/ref";
import { siteUrl } from "@/lib/site";
import { formatInstant, zonedToInstant } from "@/lib/time";
import { hashToken, newId, newJoinCode, newToken } from "@/lib/tokens";
import { cleanName, normalizeEmail } from "@/lib/validate";

type Field = "name" | "email" | "party" | "draw" | "timeZone" | "budget" | "organizerName";

/** What was typed, so a refused form comes back filled in. */
export interface CreateValues {
  name?: string;
  email?: string;
  partyDate?: string;
  partyTime?: string;
  drawDate?: string;
  drawTime?: string;
  timeZone?: string;
  budgetMin?: string;
  budgetMax?: string;
  houseRule?: string;
  organizerName?: string;
  receiptAsk?: boolean;
}

export type CreateState = {
  errors: Partial<Record<Field, string>>;
  formError?: string;
  values: CreateValues;
} | null;

const BUDGET_WORDS: Record<BudgetProblem, string> = {
  "not-a-number": "Enter both amounts as whole dollars.",
  "not-whole-dollars": "Whole dollars only.",
  negative: "Amounts can't be below zero.",
  "min-above-max": "The first amount is higher than the second.",
};

const SCHEDULE_WORDS: Record<ScheduleProblem, [Field, string]> = {
  "party-in-past": ["party", "That date has already passed."],
  "draw-in-past": ["draw", "That date has already passed."],
  "draw-not-before-party": ["draw", "Draw names before the party, so people have time to shop."],
};

export async function createExchange(_prev: CreateState, formData: FormData): Promise<CreateState> {
  const text = (key: string) => String(formData.get(key) ?? "");
  const values = {
    name: text("name"),
    email: text("email"),
    partyDate: text("partyDate"),
    partyTime: text("partyTime"),
    drawDate: text("drawDate"),
    drawTime: text("drawTime"),
    timeZone: text("timeZone"),
    budgetMin: text("budgetMin"),
    budgetMax: text("budgetMax"),
    houseRule: text("houseRule"),
    organizerName: text("organizerName"),
    receiptAsk: formData.get("receiptAsk") === "on",
  };
  const takingPart = formData.get("takingPart") === "on";
  const errors: Partial<Record<Field, string>> = {};

  const name = values.name.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!name) errors.name = "Give it a name people will recognize.";
  const organizerEmail = normalizeEmail(values.email);
  if (!organizerEmail) errors.email = "That doesn't look like an email address.";
  const organizerName = takingPart ? cleanName(values.organizerName) : null;
  if (takingPart && !organizerName) errors.organizerName = "Add your name, as the others know you.";

  const partyAt = zonedToInstant(values.partyDate, values.partyTime, values.timeZone);
  const drawAt = zonedToInstant(values.drawDate, values.drawTime, values.timeZone);
  if (Number.isNaN(partyAt)) errors.party = "Pick a date and time for the party.";
  if (Number.isNaN(drawAt)) errors.draw = "Pick a date and time for the draw.";
  if (!errors.party && !errors.draw) {
    for (const problem of validateSchedule({ now: Date.now(), partyAt, drawAt })) {
      const [field, words] = SCHEDULE_WORDS[problem];
      errors[field] ??= words;
    }
  }

  const amount = (s: string) => (s.trim() === "" ? NaN : Number(s.trim()));
  const budget = { min: amount(values.budgetMin), max: amount(values.budgetMax) };
  const budgetProblems = validateBudget(budget);
  if (budgetProblems.length > 0) errors.budget = BUDGET_WORDS[budgetProblems[0]];

  const houseRule: HouseRule = HOUSE_RULES.some((r) => r.value === values.houseRule)
    ? (values.houseRule as HouseRule)
    : "sincere";

  if (Object.keys(errors).length > 0 || !organizerEmail) return { errors, values };

  const exchangeId = newId();
  const joinCode = newJoinCode();
  const organizerToken = newToken();
  const ownId = organizerName ? newId() : null;
  const ownToken = ownId ? newToken() : null;

  await db().batch([
    db().insert(exchanges).values({
      id: exchangeId,
      name,
      organizerEmail,
      organizerParticipantId: ownId,
      partyAt: new Date(partyAt),
      drawAt: new Date(drawAt),
      timeZone: values.timeZone,
      budgetMin: budget.min,
      budgetMax: budget.max,
      receiptAsk: values.receiptAsk,
      houseRule,
      joinCode,
      ref: parseRef(formData.get("ref")),
    }),
    db().insert(linkTokens).values({ tokenHash: hashToken(organizerToken), kind: "organizer", exchangeId }),
    ...(ownId && ownToken && organizerName
      ? [
          db().insert(participants).values({ id: ownId, exchangeId, name: organizerName, email: organizerEmail }),
          db()
            .insert(linkTokens)
            .values({ tokenHash: hashToken(ownToken), kind: "participant", exchangeId, participantId: ownId }),
        ]
      : []),
  ]);

  const mail = organizerLinksEmail({
    exchangeName: name,
    joinUrl: siteUrl(`/j/${joinCode}`),
    organizerUrl: siteUrl(`/o/${organizerToken}`),
    ownUrl: ownToken ? siteUrl(`/p/${ownToken}`) : null,
    drawLabel: `on ${formatInstant(drawAt, values.timeZone, "long")}`,
    partyLabel: `on ${formatInstant(partyAt, values.timeZone, "long")}`,
  });
  const status = await sendEmail({
    kind: "organizer-links",
    to: organizerEmail,
    ...mail,
    exchangeId,
    participantId: null,
  });

  redirect(`/o/${organizerToken}?created=1${status === "sent" ? "" : `&mail=${status}`}`);
}
