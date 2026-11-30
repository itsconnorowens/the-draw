import type { Answers, PromptAnswer, TapChoice } from "../core/contract";
import {
  FUNNY_GIFTS_TAP,
  ONE_WISH,
  PLEASE_NO,
  PROMPT_MAX_LENGTH,
  PROMPTS,
  PROMPTS_TO_PICK,
  TAPS,
} from "../../content/prompts";

const CHOICES: readonly TapChoice[] = ["a", "b", "not-sure"];
const PROMPT_IDS = new Set(PROMPTS.map((p) => p.id));

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Trims and caps text the way the browser counted it: a posted "\r\n" is one character in the
 * textarea, and an emoji is never cut in half (Postgres rejects half an emoji in JSON).
 */
function clip(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return Array.from(v.replace(/\r\n?/g, "\n").trim()).slice(0, max).join("").trim();
}

/**
 * Turns whatever a form posted into answers the deck allows: known taps with known choices, at most
 * two known and distinct prompts with non-blank text, and the closing fields trimmed and capped.
 * Never throws; junk becomes empty answers.
 */
export function parseAnswers(raw: unknown, opts: { funnyTap: boolean }): Answers {
  const input = isRecord(raw) ? raw : {};
  const tapIds = new Set(TAPS.map((t) => t.id));
  if (opts.funnyTap) tapIds.add(FUNNY_GIFTS_TAP.id);

  const taps: Record<string, TapChoice> = {};
  if (isRecord(input.taps)) {
    for (const [id, choice] of Object.entries(input.taps)) {
      if (tapIds.has(id) && CHOICES.includes(choice as TapChoice)) taps[id] = choice as TapChoice;
    }
  }

  const prompts: PromptAnswer[] = [];
  if (Array.isArray(input.prompts)) {
    for (const item of input.prompts) {
      if (prompts.length === PROMPTS_TO_PICK) break;
      if (!isRecord(item) || typeof item.promptId !== "string") continue;
      const { promptId } = item;
      if (!PROMPT_IDS.has(promptId) || prompts.some((p) => p.promptId === promptId)) continue;
      const text = clip(item.text, PROMPT_MAX_LENGTH);
      if (text !== "") prompts.push({ promptId, text });
    }
  }

  return {
    taps,
    prompts,
    pleaseNo: clip(input.pleaseNo, PLEASE_NO.maxLength),
    oneWish: clip(input.oneWish, ONE_WISH.maxLength),
  };
}
