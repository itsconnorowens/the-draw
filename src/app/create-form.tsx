"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { createExchange, type CreateState } from "./actions/create";
import { HOUSE_RULES } from "@/lib/labels";
import { defaultSchedule } from "@/lib/time";
import { START } from "../../content/start";
import { usePageRef } from "./start-link";
import { useStartTracking } from "./start-tracking";
import { Card, Field, Notice, buttonClass, inputClass } from "./ui";

const noSubscription = () => () => {};

/** `zones` comes from the server, so the list the browser hydrates matches the one the server rendered. */
export function CreateForm({ zones }: { zones: readonly string[] }) {
  const [state, action, pending] = useActionState<CreateState, FormData>(
    createExchange,
    null,
  );
  // Default to the organizer's own zone, read in the browser (the server can't know it).
  const ownZone = useSyncExternalStore(
    noSubscription,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "America/Los_Angeles",
  );
  // Starting dates from the organizer's own calendar (the server can't know it). The inputs are keyed on
  // them, so they pick the dates up once the browser has them.
  const today = useSyncExternalStore(
    noSubscription,
    () => new Date().toLocaleDateString("en-CA"),
    () => "",
  );
  const starting = defaultSchedule(today);
  const [chosenZone, setZone] = useState<string | null>(null);
  const zone = chosenZone ?? ownZone;
  const options = zones.includes(zone) ? zones : [zone, ...zones];
  const [takingPart, setTakingPart] = useState(true);
  // Where the organizer came from (`/start?ref=...`), recorded on the new exchange.
  const pageRef = usePageRef();
  const errors = state?.errors ?? {};
  const v = state?.values ?? {};
  const tracking = useStartTracking(Object.keys(errors), Boolean(state?.formError));

  return (
    <form
      action={action}
      className="mt-2 flex flex-col gap-[18px]"
      noValidate
      onFocus={tracking.onFocus}
      onBlur={tracking.onBlur}
      onChange={tracking.onChange}
      onSubmit={tracking.onSubmit}
    >
      <input type="hidden" name="ref" value={pageRef} />
      {state?.formError ? <Notice tone="warn">{state.formError}</Notice> : null}

      <Field label="What's it called?" htmlFor="name" error={errors.name}>
        <input
          id="name"
          name="name"
          defaultValue={v.name}
          placeholder="Friends gift swap"
          maxLength={80}
          className={inputClass}
        />
      </Field>

      <Field
        label="Your email"
        htmlFor="email"
        helper="Your private organizer link goes here."
        error={errors.email}
      >
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={v.email}
          className={inputClass}
        />
      </Field>

      <Field
        label="The party"
        helper="When gifts get opened."
        error={errors.party}
      >
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input key={`party-${starting.partyDate}`} aria-label="Party date" name="partyDate" type="date" defaultValue={v.partyDate ?? starting.partyDate} className={inputClass} />
          <input aria-label="Party time" name="partyTime" type="time" defaultValue={v.partyTime ?? "19:00"} className={inputClass} />
        </div>
      </Field>

      <Field
        label="The draw"
        helper="When you plan to draw names. People can join until you draw, so leave time to answer and to shop."
        error={errors.draw}
      >
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input key={`draw-${starting.drawDate}`} aria-label="Draw date" name="drawDate" type="date" defaultValue={v.drawDate ?? starting.drawDate} className={inputClass} />
          <input aria-label="Draw time" name="drawTime" type="time" defaultValue={v.drawTime ?? "19:00"} className={inputClass} />
        </div>
      </Field>

      <Card className="flex flex-col gap-4">
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="takingPart"
            checked={takingPart}
            onChange={(e) => setTakingPart(e.target.checked)}
            className="mt-1 size-4 accent-ink"
          />
          <span className="block font-bold">I&apos;m taking part too</span>
        </label>
        {takingPart ? (
          <Field
            label="Your name"
            htmlFor="organizerName"
            helper="As the others know you."
            error={errors.organizerName}
          >
            <input
              id="organizerName"
              name="organizerName"
              autoComplete="given-name"
              defaultValue={v.organizerName}
              maxLength={60}
              className={inputClass}
            />
          </Field>
        ) : null}
      </Card>

      {/* The optional settings start filled in, so they wait behind one fold; it opens on its own if the
          server flags one of them. Folded fields still submit. */}
      <details
        className="group rounded-2xl border-2 border-ink/30 p-3.5"
        open={Boolean(errors.timeZone || errors.budget) || undefined}
        onToggle={(e) => tracking.onOptionsToggle(e.currentTarget.open)}
      >
        <summary className="flex min-h-11 cursor-pointer list-none flex-col justify-center">
          <span className="font-bold">
            {START.moreOptions}{" "}
            <span
              aria-hidden
              className="inline-block transition-transform group-open:rotate-90"
            >
              ›
            </span>
          </span>
          <span className="text-sm text-muted">{START.moreOptionsNote}</span>
        </summary>
        <div className="mt-4 flex flex-col gap-[18px]">
          <Field label="Time zone" htmlFor="timeZone" error={errors.timeZone}>
            <select
              id="timeZone"
              name="timeZone"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className={inputClass}
            >
              {options.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Budget"
            helper="In whole dollars."
            error={errors.budget}
          >
            <div className="flex items-center gap-2">
              <span className="text-muted">$</span>
              <input
                aria-label="Lowest amount"
                name="budgetMin"
                inputMode="numeric"
                defaultValue={v.budgetMin ?? "25"}
                className={inputClass}
              />
              <span className="text-muted">to $</span>
              <input
                aria-label="Highest amount"
                name="budgetMax"
                inputMode="numeric"
                defaultValue={v.budgetMax ?? "50"}
                className={inputClass}
              />
            </div>
          </Field>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 font-bold">House rule</legend>
            {HOUSE_RULES.map((rule) => (
              <label
                key={rule.value}
                className="surface flex cursor-pointer gap-3 rounded-2xl border-2 border-ink bg-card p-3.5 text-ink has-checked:bg-tint"
              >
                <input
                  type="radio"
                  name="houseRule"
                  value={rule.value}
                  defaultChecked={(v.houseRule ?? "sincere") === rule.value}
                  className="mt-1 size-4 accent-ink"
                />
                <span>
                  <span className="block font-bold">{rule.label}</span>
                  <span className="block text-sm text-muted">
                    {rule.helper}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>

          <label className="flex min-h-11 cursor-pointer gap-3">
            <input
              type="checkbox"
              name="receiptAsk"
              defaultChecked={v.receiptAsk ?? true}
              className="mt-1 size-4 accent-ink"
            />
            <span>
              <span className="block font-bold">
                Ask everyone for a gift receipt
              </span>
              <span className="block text-sm text-muted">
                So a gift that misses can be swapped.
              </span>
            </span>
          </label>
        </div>
      </details>

      <button
        type="submit"
        disabled={pending}
        className={`${buttonClass} mt-1.5`}
      >
        {pending ? "Setting it up…" : "Create the exchange"}
      </button>
    </form>
  );
}
