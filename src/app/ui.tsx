import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-xl border border-line bg-card px-3.5 py-3 text-base text-ink placeholder:text-faint focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10";

export const buttonClass =
  "inline-flex w-full items-center justify-center rounded-xl bg-ink px-5 py-3.5 text-base font-semibold text-paper transition hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60";

/** The outlined button, for a second action beside the main one. */
export const secondaryButtonClass =
  "inline-flex w-full items-center justify-center rounded-xl border-[1.5px] border-ink px-5 py-3.5 text-base font-semibold text-ink transition hover:bg-ink/5 disabled:cursor-wait disabled:opacity-60";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-20 pt-6">
      <p className="mb-7 font-serif text-lg font-semibold tracking-tight">The Draw</p>
      {children}
    </main>
  );
}

export function Title({ children, kicker }: { children: ReactNode; kicker?: string }) {
  return (
    <header>
      {kicker ? <p className="text-sm font-medium uppercase tracking-wide text-accent">{kicker}</p> : null}
      <h1 className="mt-1 font-serif text-[2rem] font-semibold leading-[1.1] tracking-tight">{children}</h1>
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-card p-4 ${className}`}>{children}</div>;
}

export function Field(props: {
  label: string;
  htmlFor?: string;
  helper?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={props.htmlFor} className="block font-semibold">
        {props.label}
      </label>
      {props.helper ? <p className="text-sm text-muted">{props.helper}</p> : null}
      {props.children}
      {props.error ? (
        <p role="alert" className="text-sm font-medium text-accent">
          {props.error}
        </p>
      ) : null}
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  const look = tone === "warn" ? "border-accent/40 bg-accent/5" : "border-line bg-card";
  return (
    <div role={tone === "warn" ? "alert" : "status"} className={`rounded-2xl border p-4 text-[15px] leading-relaxed ${look}`}>
      {children}
    </div>
  );
}

/** A short list of label and value pairs, such as when names are drawn. */
export function Facts({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <dl className="divide-y divide-line rounded-2xl border border-line bg-card px-4">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2.5 text-[15px]">
          <dt className="shrink-0 whitespace-nowrap text-muted">{label}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A section's heading inside a page, below the page's Title. */
export function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="font-serif text-[1.4rem] font-semibold leading-tight tracking-tight">{children}</h2>;
}

/** A small label above a block of content, such as "At a glance". */
export function Label({ children }: { children: ReactNode }) {
  return <p className="text-sm font-medium uppercase tracking-wide text-muted">{children}</p>;
}

/** Prompt answers as cards: the question small, the answer below it. */
export function AnswerList({ items }: { items: readonly { key: string; question: string; answer: string }[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.key} className="rounded-2xl border border-line bg-card p-4">
          <p className="text-sm text-muted">{item.question}</p>
          <p className="mt-1 whitespace-pre-line text-[17px] leading-relaxed">{item.answer}</p>
        </li>
      ))}
    </ul>
  );
}

export function Loading() {
  return <p className="animate-pulse text-muted">Loading…</p>;
}
