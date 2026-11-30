"use client";

import { useActionState } from "react";
import type { NudgeState } from "../../actions/nudge";
import { pillButtonClass } from "../../ui";

export function NudgeButton({ action }: { action: (prev: NudgeState) => Promise<NudgeState> }) {
  const [state, run, pending] = useActionState<NudgeState>(action, null);
  if (state?.ok) return <span className="text-sm font-bold text-muted">Nudged</span>;
  return (
    <form action={run} className="shrink-0 text-right">
      <button type="submit" disabled={pending} className={pillButtonClass}>
        {pending ? "Sending…" : "Nudge"}
      </button>
      {state ? <p className="mt-1 max-w-36 text-xs font-bold">{state.message}</p> : null}
    </form>
  );
}
