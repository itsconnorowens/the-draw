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
  PROMPTS_TO_PICK,
  QUESTIONNAIRE_COPY,
  TAPS,
  type TapPair,
} from "../../content/prompts";
import type { SaveState } from "./actions/answers";
import { Notice, buttonClass, inputClass } from "./ui";

type Save = (prev: SaveState, formData: FormData) => Promise<SaveState>;

function Tap({ tap, chosen, notSureLabel }: { tap: TapPair; chosen?: TapChoice; notSureLabel: string }) {
  const name = `tap:${tap.id}`;
  const option = (value: TapChoice, label: string, look: string) => (
    <label className={`cursor-pointer has-checked:bg-ink has-checked:text-paper has-focus-visible:ring-2 has-focus-visible:ring-ink/30 ${look}`}>
      <input type="radio" name={name} value={value} defaultChecked={chosen === value} className="sr-only" />
      {label}
    </label>
  );
  return (
    <div role="radiogroup" aria-label={tap.stem} className="rounded-2xl border border-line bg-card p-4">
      <p className="mb-3 font-semibold">{tap.stem}</p>
      <div className="grid grid-cols-2 gap-2">
        {option("a", tap.a, "rounded-xl border-[1.5px] border-ink px-3 py-2.5 text-center text-[15px] leading-snug")}
        {option("b", tap.b, "rounded-xl border-[1.5px] border-ink px-3 py-2.5 text-center text-[15px] leading-snug")}
      </div>
      <div className="mt-2">
        {option("not-sure", notSureLabel, "inline-block rounded-full border border-line px-3 py-1 text-sm text-muted has-checked:border-ink")}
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
}) {
  // A Save that can't reach the server says so instead of throwing to an error page, and the form is
  // submitted by hand (not through `action`) so React never resets what the person typed.
  const [state, save, pending] = useActionState<SaveState, FormData>(async (prev, formData) => {
    try {
      return await props.action(prev, formData);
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
  const full = picked.length >= PROMPTS_TO_PICK;

  return (
    <form
      className="space-y-9"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => save(formData));
      }}
    >
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold">{QUESTIONNAIRE_COPY.tapsHeading}</h2>
        <p className="text-muted">{QUESTIONNAIRE_COPY.tapsHelper}</p>
        {TAPS.map((tap) => (
          <Tap key={tap.id} tap={tap} chosen={taps[tap.id]} notSureLabel={NOT_SURE} />
        ))}
        {props.funnyTap ? (
          <Tap tap={FUNNY_GIFTS_TAP} chosen={taps[FUNNY_GIFTS_TAP.id]} notSureLabel={FUNNY_GIFTS_TAP.notSure} />
        ) : null}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-2xl font-semibold">{QUESTIONNAIRE_COPY.promptsHeading}</h2>
          <p className="text-sm text-muted" aria-live="polite">
            {picked.length} of {PROMPTS_TO_PICK} picked
          </p>
        </div>
        <p className="text-muted">{QUESTIONNAIRE_COPY.promptsHelper}</p>
        {PROMPTS.map((prompt) =>
          picked.includes(prompt.id) ? (
            <div key={prompt.id} className="space-y-2 rounded-2xl border-[1.5px] border-ink bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <label htmlFor={`text-${prompt.id}`} className="font-semibold">
                  {prompt.text}
                </label>
                <button
                  type="button"
                  onClick={() => setPicked((ids) => ids.filter((id) => id !== prompt.id))}
                  className="shrink-0 text-sm text-muted underline underline-offset-2"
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
                className={`${inputClass} resize-none`}
              />
            </div>
          ) : (
            <button
              key={prompt.id}
              type="button"
              disabled={full}
              onClick={() => setPicked((ids) => (ids.length < PROMPTS_TO_PICK ? [...ids, prompt.id] : ids))}
              className="block w-full rounded-2xl border border-line bg-card p-4 text-left font-semibold transition enabled:hover:border-ink disabled:opacity-40"
            >
              {prompt.text}
            </button>
          ),
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold">{QUESTIONNAIRE_COPY.closingHeading}</h2>
        {[
          { field: PLEASE_NO, name: "pleaseNo", value: props.answers?.pleaseNo },
          { field: ONE_WISH, name: "oneWish", value: props.answers?.oneWish },
        ].map(({ field, name, value }) => (
          <div key={name} className="space-y-2 rounded-2xl border border-line bg-card p-4">
            <label htmlFor={name} className="block font-semibold">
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
              className={`${inputClass} resize-none`}
            />
          </div>
        ))}
      </section>

      <div className="space-y-3">
        {state ? <Notice tone={state.ok ? "info" : "warn"}>{state.message}</Notice> : null}
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : "Save my answers"}
        </button>
        <p className="text-center text-sm text-muted">{props.editNote}</p>
      </div>
    </form>
  );
}
