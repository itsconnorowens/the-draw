"use client";

import { useActionState } from "react";
import { join, type JoinState } from "../../actions/join";
import { Field, Notice, buttonClass, inputClass } from "../../ui";

/**
 * The join form. Once names are drawn (`closed`), it only asks for an email: someone already in gets a
 * fresh link by email, never on screen.
 */
export function JoinForm({ code, closed = false }: { code: string; closed?: boolean }) {
  const [state, action, pending] = useActionState<JoinState, FormData>(join.bind(null, code), null);
  const errors = state?.errors ?? {};
  return (
    <form action={action} className="flex flex-col gap-[18px]" noValidate>
      {state?.message ? <Notice tone={state.tone}>{state.message}</Notice> : null}
      {closed ? null : (
        <Field label="Your name" htmlFor="name" helper="As the group knows you." error={errors.name}>
          <input id="name" name="name" autoComplete="given-name" defaultValue={state?.values?.name} maxLength={60} className={inputClass} />
        </Field>
      )}
      <Field
        label={closed ? "Already in? Your email" : "Your email"}
        htmlFor="email"
        helper={closed ? "We'll email your private link again." : "We'll send your private link here."}
        error={errors.email}
      >
        <input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} className={inputClass} />
      </Field>
      <button type="submit" disabled={pending} className={`${buttonClass} mt-1.5`}>
        {closed ? (pending ? "Sending…" : "Email me my link") : pending ? "Joining…" : "Join"}
      </button>
    </form>
  );
}
