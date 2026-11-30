"use client";

import { useActionState } from "react";
import type { NudgeState } from "../../actions/nudge";

export function NudgeButton({ action }: { action: (prev: NudgeState) => Promise<NudgeState> }) {
  const [state, run, pending] = useActionState<NudgeState>(action, null);
  if (state?.ok) return <span className="text-sm text-muted">Nudged</span>;
  return (
    <form action={run} className="shrink-0 text-right">
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border-[1.5px] border-ink px-3.5 py-1.5 text-sm font-semibold disabled:opacity-60"
      >
        {pending ? "Sending…" : "Nudge"}
      </button>
      {state ? <p className="mt-1 max-w-36 text-xs text-accent">{state.message}</p> : null}
    </form>
  );
}
