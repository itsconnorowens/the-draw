"use client";

import { useActionState, useState } from "react";
import { ErrorText, buttonClass, linkButtonClass, secondaryButtonClass } from "./ui";

export type SimpleAction = () => Promise<{ message: string } | null>;

const looks = {
  primary: buttonClass,
  outline: secondaryButtonClass,
  link: linkButtonClass,
} as const;

/**
 * A button for a server action. With a `prompt`, the first tap asks and a second confirms, for actions
 * that can't be undone (Remove, Redraw, sending email to everyone).
 */
export function ActionButton(props: {
  action: SimpleAction;
  label: string;
  look?: keyof typeof looks;
  prompt?: string;
  confirmLabel?: string;
}) {
  const look = props.look ?? "outline";
  const [asking, setAsking] = useState(false);
  const [state, run, pending] = useActionState(async () => {
    try {
      const result = await props.action();
      setAsking(false);
      return result;
    } catch {
      return { message: "We couldn't reach the server. Try again in a moment." };
    }
  }, null);
  const message = state?.message ? <ErrorText>{state.message}</ErrorText> : null;

  if (props.prompt && !asking) {
    return (
      <div className="flex flex-col items-start gap-2">
        <button type="button" onClick={() => setAsking(true)} className={looks[look]}>
          {props.label}
        </button>
        {message}
      </div>
    );
  }
  return (
    <form action={run} className="flex w-full flex-col gap-2.5">
      {props.prompt ? <p className="text-[15px] leading-normal">{props.prompt}</p> : null}
      <div className={props.prompt ? "flex gap-2" : undefined}>
        <button type="submit" disabled={pending} className={props.prompt && look === "link" ? looks.outline : looks[look]}>
          {pending ? "One moment…" : props.prompt ? (props.confirmLabel ?? "Yes") : props.label}
        </button>
        {props.prompt ? (
          <button type="button" onClick={() => setAsking(false)} className={looks.outline}>
            Cancel
          </button>
        ) : null}
      </div>
      {message}
    </form>
  );
}
