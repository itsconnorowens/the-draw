"use client";

import { useActionState, useState } from "react";
import type { DrawMode } from "@/core/contract";
import { DRAW_COPY } from "../../../../content/clues";
import type { OrganizeState } from "../../actions/organize";
import { Card, Notice, SectionHeading, buttonClass, secondaryButtonClass } from "../../ui";

const MODES: readonly DrawMode[] = ["one-way", "mutual-pairs"];

/** "How the draw works" beside the Draw button, the mode choice, and a confirm before drawing. */
export function DrawCard(props: {
  /** Per mode: null when a draw works, else why not (from the core's failure reason). */
  feasibility: Readonly<Record<DrawMode, string | null>>;
  waiting: number;
  draw: (prev: OrganizeState, formData: FormData) => Promise<OrganizeState>;
  /** The reason already shown beside the pairs, so it isn't repeated here. */
  shownAbove: string | null;
}) {
  const [mode, setMode] = useState<DrawMode>("one-way");
  const [asking, setAsking] = useState(false);
  const [state, run, pending] = useActionState(async (prev: OrganizeState, formData: FormData) => {
    try {
      return await props.draw(prev, formData);
    } catch {
      return { message: "We couldn't reach the server. Try again in a moment." };
    }
  }, null);
  const problem = props.feasibility[mode];

  return (
    <section className="space-y-3">
      <SectionHeading>{DRAW_COPY.howHeading}</SectionHeading>
      <ul className="list-disc space-y-1 pl-5 text-[17px] leading-relaxed">
        {DRAW_COPY.how.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <Card>
        <form action={run} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="sr-only">How names are drawn</legend>
            {MODES.map((m) => (
              <label
                key={m}
                className="flex cursor-pointer gap-3 rounded-xl border border-line p-3 has-checked:border-ink has-checked:bg-paper"
              >
                <input
                  type="radio"
                  name="mode"
                  value={m}
                  checked={mode === m}
                  onChange={() => {
                    setMode(m);
                    setAsking(false);
                  }}
                  className="mt-1 accent-ink"
                />
                <span>
                  <span className="block font-semibold">{DRAW_COPY.modes[m].label}</span>
                  <span className="block text-sm text-muted">{DRAW_COPY.modes[m].helper}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {problem && problem === props.shownAbove ? (
            <p className="text-sm text-muted">No draw works with the pairs above yet.</p>
          ) : problem ? (
            <Notice tone="warn">{problem}</Notice>
          ) : null}
          {asking && !problem ? (
            <div className="space-y-3">
              <p className="text-[15px] leading-relaxed">
                {DRAW_COPY.confirm}
                {props.waiting > 0
                  ? ` ${props.waiting === 1 ? "1 person hasn't" : `${props.waiting} people haven't`} answered yet.`
                  : ""}
              </p>
              <div className="flex gap-2">
                <button type="submit" disabled={pending} className={buttonClass}>
                  {pending ? "Drawing…" : DRAW_COPY.confirmButton}
                </button>
                <button type="button" onClick={() => setAsking(false)} className={secondaryButtonClass}>
                  Not yet
                </button>
              </div>
            </div>
          ) : (
            <button type="button" disabled={problem !== null} onClick={() => setAsking(true)} className={buttonClass}>
              {DRAW_COPY.button}
            </button>
          )}
          {state?.message ? (
            <p role="alert" className="text-sm font-medium text-accent">
              {state.message}
            </p>
          ) : null}
        </form>
      </Card>
    </section>
  );
}
