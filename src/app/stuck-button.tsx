"use client";

import { useActionState } from "react";
import { GIVER_COPY } from "../../content/clues";
import { secondaryButtonClass } from "./ui";

export type StuckAction = () => Promise<{ error: string } | null>;

/** The "I'm stuck" button. The server records the tap and the page re-renders with the wish. */
export function StuckButton({ action }: { action: StuckAction }) {
  const [state, run, pending] = useActionState(async () => {
    try {
      return await action();
    } catch {
      return { error: "We couldn't reach the server. Try again in a moment." };
    }
  }, null);
  return (
    <form action={run} className="space-y-2">
      <button type="submit" disabled={pending} className={secondaryButtonClass}>
        {pending ? "One moment…" : GIVER_COPY.stuck.button}
      </button>
      {state?.error ? (
        <p role="alert" className="text-sm font-medium text-accent">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
