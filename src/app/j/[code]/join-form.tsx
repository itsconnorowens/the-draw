"use client";

import { useActionState } from "react";
import { join, type JoinState } from "../../actions/join";
import { Field, Notice, buttonClass, inputClass } from "../../ui";

export function JoinForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState<JoinState, FormData>(join.bind(null, code), null);
  const errors = state?.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      {state?.message ? <Notice tone={state.tone}>{state.message}</Notice> : null}
      <Field label="Your name" htmlFor="name" helper="As the group knows you." error={errors.name}>
        <input id="name" name="name" autoComplete="given-name" defaultValue={state?.values?.name} maxLength={60} className={inputClass} />
      </Field>
      <Field label="Your email" htmlFor="email" helper="We'll send your private link here." error={errors.email}>
        <input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} className={inputClass} />
      </Field>
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Joining…" : "Join"}
      </button>
    </form>
  );
}
