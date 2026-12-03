import type { Answers, PromptAnswer, TapChoice } from "../core/contract";
import {
  FUNNY_GIFTS_TAP,
  ONE_WISH,
  PLEASE_NO,
  PROMPT_MAX_LENGTH,
  PROMPTS,
  PROMPTS_MAX,
  PROMPTS_MIN,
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
 * `PROMPTS_MAX` known and distinct prompts with non-blank text, and the closing fields trimmed and capped.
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
      if (prompts.length === PROMPTS_MAX) break;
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

/**
 * The questionnaire form's fields as answers: `tap:<id>` radios, `text:<promptId>` answers and the two
 * closing fields, through `parseAnswers`. The browser runs it to check before saving, and the server runs
 * it to save, so both read the form the same way.
 */
export function answersFromForm(formData: FormData, opts: { funnyTap: boolean }): Answers {
  const raw: { taps: Record<string, string>; prompts: { promptId: string; text: string }[]; pleaseNo: string; oneWish: string } = {
    taps: {},
    prompts: [],
    pleaseNo: String(formData.get("pleaseNo") ?? ""),
    oneWish: String(formData.get("oneWish") ?? ""),
  };
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    if (key.startsWith("tap:")) raw.taps[key.slice(4)] = value;
    if (key.startsWith("text:")) raw.prompts.push({ promptId: key.slice(5), text: value });
  }
  return parseAnswers(raw, opts);
}

/**
 * Whether answers have enough prompts to save: at least `PROMPTS_MIN` (a page rule, Connor's choice
 * 2026-12-02). Stricter than the core's `isComplete`, which counts one as answered (SPEC.md rule 11).
 */
export function enoughPrompts(answers: Pick<Answers, "prompts">): boolean {
  return answers.prompts.length >= PROMPTS_MIN;
}
