"use client";

import { useActionState } from "react";
import { REVEAL_COPY } from "../../content/clues";
import { Card, Title, buttonClass } from "./ui";

export type RevealAction = () => Promise<{ error: string } | null>;

/** "Your draw is ready" with the button whose tap counts as opened (Connor's choice, 2026-11-30). */
export function RevealGate({ exchangeName, action }: { exchangeName: string; action: RevealAction }) {
  const [state, run, pending] = useActionState(async () => {
    try {
      return await action();
    } catch {
      return { error: "We couldn't reach the server. Try again in a moment." };
    }
  }, null);
  return (
    <div className="space-y-7">
      <Title kicker={exchangeName}>{REVEAL_COPY.heading}</Title>
      <Card className="space-y-4">
        <p className="text-[17px] leading-relaxed">{REVEAL_COPY.body}</p>
        <form action={run} className="space-y-2">
          <button type="submit" disabled={pending} className={buttonClass}>
            {pending ? "One moment…" : REVEAL_COPY.button}
          </button>
          {state?.error ? (
            <p role="alert" className="text-sm font-medium text-accent">
              {state.error}
            </p>
          ) : null}
        </form>
      </Card>
    </div>
  );
}
