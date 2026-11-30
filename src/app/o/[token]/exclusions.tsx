"use client";

import { useActionState } from "react";
import { DRAW_COPY } from "../../../../content/clues";
import type { OrganizeState } from "../../actions/organize";
import { ActionButton, type SimpleAction } from "../../confirm-button";
import { Card, ErrorText, Label, Notice, SectionHeading, inputClass, secondaryButtonClass } from "../../ui";

export interface PairRow {
  readonly key: string;
  readonly label: string;
  readonly remove: SimpleAction;
}

/**
 * Who can't draw whom: pick two people (each shown with their email, so two people with the same name
 * can be told apart), the pairs so far, and whether a draw works with them.
 */
export function ExclusionsCard(props: {
  people: readonly { id: string; name: string; email: string }[];
  pairs: readonly PairRow[];
  add: (prev: OrganizeState, formData: FormData) => Promise<OrganizeState>;
  problem: string | null;
}) {
  const [state, run, pending] = useActionState(async (prev: OrganizeState, formData: FormData) => {
    try {
      return await props.add(prev, formData);
    } catch {
      return { message: "We couldn't reach the server. Try again in a moment." };
    }
  }, null);
  const options = props.people.map((p) => (
    <option key={p.id} value={p.id}>
      {p.name} · {p.email}
    </option>
  ));
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading>{DRAW_COPY.exclusionsHeading}</SectionHeading>
      <p className="leading-normal text-muted">{DRAW_COPY.exclusionsHelper}</p>
      {props.pairs.length > 0 ? (
        <ul className="surface divide-y-2 divide-dashed divide-dash rounded-2xl border-2 border-ink bg-card px-4 text-ink">
          {props.pairs.map((pair) => (
            <li key={pair.key} className="flex items-center justify-between gap-3 py-1.5">
              <span className="min-w-0 font-medium">{pair.label}</span>
              <div className="shrink-0">
                <ActionButton action={pair.remove} label="Remove" look="link" />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {props.people.length >= 2 ? (
        <Card>
          <form action={run} className="flex flex-col gap-3">
            <Label>Add a pair</Label>
            <select name="a" aria-label="First person" defaultValue="" className={inputClass}>
              <option value="" disabled>
                Pick someone
              </option>
              {options}
            </select>
            <select name="b" aria-label="Second person" defaultValue="" className={inputClass}>
              <option value="" disabled>
                …and who they can&apos;t draw
              </option>
              {options}
            </select>
            <button type="submit" disabled={pending} className={secondaryButtonClass}>
              {pending ? "Adding…" : "Add this pair"}
            </button>
            {state?.message ? <ErrorText>{state.message}</ErrorText> : null}
          </form>
        </Card>
      ) : null}
      {props.problem ? <Notice tone="warn">{props.problem}</Notice> : props.pairs.length > 0 ? <Notice>{DRAW_COPY.works}</Notice> : null}
    </section>
  );
}
