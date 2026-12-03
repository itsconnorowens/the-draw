"use client";

import { startTransition, useActionState, useState } from "react";
import type { Answers, TapChoice } from "@/core/contract";
import {
  FUNNY_GIFTS_TAP,
  NOT_SURE,
  ONE_WISH,
  PLEASE_NO,
  PROMPT_MAX_LENGTH,
  PROMPTS,
  PROMPTS_MAX,
  QUESTIONNAIRE_COPY,
  TAPS,
  type TapPair,
} from "../../content/prompts";
import { answersFromForm, enoughPrompts } from "@/lib/answers";
import type { SaveState } from "./actions/answers";
import { Notice, SectionHeading, buttonClass, linkButtonClass, textareaClass } from "./ui";

type Save = (prev: SaveState, formData: FormData) => Promise<SaveState>;

function Tap({ tap, chosen, notSureLabel }: { tap: TapPair; chosen?: TapChoice; notSureLabel: string }) {
  const name = `tap:${tap.id}`;
  const option = (value: TapChoice, label: string, look: string) => (
    <label
      className={`flex cursor-pointer items-center justify-center border-2 border-ink has-checked:bg-ink has-checked:text-card has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${look}`}
    >
      <input type="radio" name={name} value={value} defaultChecked={chosen === value} className="sr-only" />
      {label}
    </label>
  );
  return (
    <div role="radiogroup" aria-label={tap.stem} className="surface rounded-2xl border-2 border-ink bg-card p-4 text-ink">
      <p className="mb-3 font-bold">{tap.stem}</p>
      <div className="grid grid-cols-2 gap-2">
        {option("a", tap.a, "min-h-12 rounded-xl px-3 py-2.5 text-center text-[15px] font-medium leading-snug")}
        {option("b", tap.b, "min-h-12 rounded-xl px-3 py-2.5 text-center text-[15px] font-medium leading-snug")}
      </div>
      <div className="mt-2 flex">
        {option("not-sure", notSureLabel, "min-h-11 rounded-full px-4 text-sm font-medium")}
      </div>
    </div>
  );
}

export function Questionnaire(props: {
  answers: Answers | null;
  funnyTap: boolean;
  action: Save;
  /** Shown under the Save button, e.g. "You can change these until names are drawn on Thursday, December 11." */
  editNote: string;
  /** Called with what was saved, once a Save succeeds (the page then shows the "all set" screen). */
  onSaved?: (answers: Answers) => void;
}) {
  const { onSaved, funnyTap } = props;
  // Save needs `PROMPTS_MIN` answered prompts. Checked here first, so a short form never leaves the page
  // and nothing typed is touched; the server checks it again.
  const [short, setShort] = useState(false);
  // A Save that can't reach the server says so instead of throwing to an error page, and the form is
  // submitted by hand (not through `action`) so React never resets what the person typed.
  const [state, save, pending] = useActionState<SaveState, FormData>(async (prev, formData) => {
    try {
      const result = await props.action(prev, formData);
      if (result?.ok) onSaved?.(answersFromForm(formData, { funnyTap }));
      return result;
    } catch {
      return {
        ok: false,
        message: "We couldn't reach the server, so nothing was saved. Your answers are still here: try again in a moment.",
        at: Date.now(),
      };
    }
  }, null);
  const initialText = Object.fromEntries((props.answers?.prompts ?? []).map((p) => [p.promptId, p.text]));
  const [picked, setPicked] = useState<string[]>(() => (props.answers?.prompts ?? []).map((p) => p.promptId));
  const taps = props.answers?.taps ?? {};
  const full = picked.length >= PROMPTS_MAX;
  const notice = short
    ? { ok: false, message: QUESTIONNAIRE_COPY.promptsShort }
    : state;

  return (
    <form
      className="flex flex-col gap-9"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const enough = enoughPrompts(answersFromForm(formData, { funnyTap }));
        setShort(!enough);
        if (enough) startTransition(() => save(formData));
      }}
    >
      <section className="flex flex-col gap-3">
        <SectionHeading>{QUESTIONNAIRE_COPY.tapsHeading}</SectionHeading>
        <p className="text-muted">{QUESTIONNAIRE_COPY.tapsHelper}</p>
        {TAPS.map((tap) => (
          <Tap key={tap.id} tap={tap} chosen={taps[tap.id]} notSureLabel={NOT_SURE} />
        ))}
        {props.funnyTap ? (
          <Tap tap={FUNNY_GIFTS_TAP} chosen={taps[FUNNY_GIFTS_TAP.id]} notSureLabel={FUNNY_GIFTS_TAP.notSure} />
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <SectionHeading>{QUESTIONNAIRE_COPY.promptsHeading}</SectionHeading>
          <p className="text-sm font-bold text-muted" aria-live="polite">
            {QUESTIONNAIRE_COPY.promptsCount(picked.length)}
          </p>
        </div>
        <p className="text-muted">{QUESTIONNAIRE_COPY.promptsHelper}</p>
        {PROMPTS.map((prompt) =>
          picked.includes(prompt.id) ? (
            <div key={prompt.id} className="surface flex flex-col gap-2 rounded-2xl border-2 border-ink bg-chip p-4 text-ink">
              <div className="flex items-start justify-between gap-3">
                <label htmlFor={`text-${prompt.id}`} className="pt-2.5 font-bold">
                  {prompt.text}
                </label>
                <button
                  type="button"
                  onClick={() => setPicked((ids) => ids.filter((id) => id !== prompt.id))}
                  className={`${linkButtonClass} shrink-0`}
                >
                  Remove
                </button>
              </div>
              <textarea
                id={`text-${prompt.id}`}
                name={`text:${prompt.id}`}
                defaultValue={initialText[prompt.id]}
                placeholder={prompt.placeholder}
                maxLength={PROMPT_MAX_LENGTH}
                rows={2}
                className={textareaClass}
              />
            </div>
          ) : (
            <button
              key={prompt.id}
              type="button"
              disabled={full}
              onClick={() => setPicked((ids) => (ids.length < PROMPTS_MAX ? [...ids, prompt.id] : ids))}
              className="surface block min-h-12 w-full rounded-2xl border-2 border-ink bg-card p-4 text-left font-bold text-ink disabled:cursor-not-allowed disabled:opacity-45"
            >
              {prompt.text}
            </button>
          ),
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeading>{QUESTIONNAIRE_COPY.closingHeading}</SectionHeading>
        {[
          { field: PLEASE_NO, name: "pleaseNo", value: props.answers?.pleaseNo },
          { field: ONE_WISH, name: "oneWish", value: props.answers?.oneWish },
        ].map(({ field, name, value }) => (
          <div key={name} className="surface flex flex-col gap-2 rounded-2xl border-2 border-ink bg-card p-4 text-ink">
            <label htmlFor={name} className="block font-bold">
              {field.label}
            </label>
            <p className="text-sm text-muted">{field.helper}</p>
            <textarea
              id={name}
              name={name}
              defaultValue={value}
              placeholder={field.placeholder}
              maxLength={field.maxLength}
              rows={2}
              className={textareaClass}
            />
          </div>
        ))}
      </section>

      <div className="flex flex-col gap-3">
        {notice ? <Notice tone={notice.ok ? "info" : "warn"}>{notice.message}</Notice> : null}
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : "Save my answers"}
        </button>
        <p className="text-center text-sm text-muted">{props.editNote}</p>
      </div>
    </form>
  );
}
