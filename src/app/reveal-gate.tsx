"use client";

import { useActionState } from "react";
import { REVEAL_COPY } from "../../content/clues";
import { Drawing, buttonClass } from "./ui";

export type RevealAction = () => Promise<{ error: string } | null>;

/**
 * "Your draw is ready" with the button whose tap counts as opened (Connor's choice, 2026-11-30), laid
 * out as the sealed Direction C mock. Render it in a cobalt, flush `Shell`.
 */
export function RevealGate({ exchangeName, action, banner }: { exchangeName: string; action: RevealAction; banner?: React.ReactNode }) {
  const [state, run, pending] = useActionState(async () => {
    try {
      return await action();
    } catch {
      return { error: "We couldn't reach the server. Try again in a moment." };
    }
  }, null);
  return (
    <div className="flex flex-1 flex-col gap-5 pb-12">
      {banner}
      <div className="flex flex-1 flex-col justify-center gap-[22px]">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-cobalt-soft">{exchangeName}</p>
        <Drawing name="envelope" className="mb-3 mt-2 w-[262px] -rotate-[5deg] self-center" />
        <h1 className="font-display text-[40px] font-bold leading-[1.04] tracking-[-0.015em]">{REVEAL_COPY.heading}</h1>
        <p className="text-[17px] leading-normal text-cobalt-pale">{REVEAL_COPY.body}</p>
      </div>
      <form action={run} className="flex flex-col gap-3">
        {state?.error ? (
          <p role="alert" className="text-sm font-bold">
            {state.error}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className={`${buttonClass} h-[58px]`}>
          {pending ? "One moment…" : REVEAL_COPY.button}
        </button>
      </form>
    </div>
  );
}
