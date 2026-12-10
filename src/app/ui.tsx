import Image from "next/image";
import type { ReactNode } from "react";
import type { FieldColor } from "@/lib/field";

export type { FieldColor };

/*
 * Direction C's shared pieces. Every screen builds from these and the theme tokens in globals.css, so a
 * later restyle changes this file, not the pages.
 */

export const inputClass =
  "h-[50px] w-full rounded-xl border-2 border-ink bg-card px-3.5 text-base text-ink placeholder:text-faint";

/** A multi-line input: the input's look, its own height. */
export const textareaClass =
  "w-full resize-none rounded-xl border-2 border-ink bg-card px-3.5 py-3 text-base leading-relaxed text-ink placeholder:text-faint";

/** The one primary action on a screen: the only element with the offset shadow. */
export const buttonClass =
  "inline-flex h-14 w-[calc(100%-5px)] items-center justify-center rounded-[14px] border-2 border-ink bg-card px-5 text-lg font-bold text-ink shadow-[5px_5px_0_var(--tone-shadow)] transition-[transform,box-shadow] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0_var(--tone-shadow)] disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none";

/** A second action: the primary's shape with no shadow. */
export const secondaryButtonClass =
  "inline-flex h-[54px] w-full items-center justify-center rounded-[14px] border-2 border-ink bg-card px-5 text-[17px] font-bold text-ink disabled:cursor-not-allowed disabled:opacity-55";

/** A small round-ended button inside a row (Nudge, Copy), still 44px tall. */
export const pillButtonClass =
  "inline-flex h-11 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-card px-4 text-sm font-bold text-ink disabled:opacity-55";

/** A text-only action (Remove), padded out to a 44px target. */
export const linkButtonClass =
  "inline-flex min-h-11 items-center text-sm font-bold underline decoration-2 underline-offset-4 disabled:opacity-55";

/**
 * The page: one bold field colour, the wordmark, and a narrow column. `flush` drops the bottom padding,
 * for screens whose last block runs to the bottom edge (the giver page's sheet, the sealed reveal).
 */
export function Shell({ children, field = "marigold", flush = false }: { children: ReactNode; field?: FieldColor; flush?: boolean }) {
  // Both fields are dark (pine and cranberry, globals.css), so both carry white text.
  const look = field === "cobalt" ? "field-cobalt bg-cobalt text-card" : "field-marigold bg-marigold text-card";
  return (
    <div className={`flex min-h-dvh flex-col overflow-x-clip ${look}`}>
      <main className={`mx-auto flex w-full max-w-md flex-1 flex-col px-[22px] pt-5 ${flush ? "" : "pb-20"}`}>
        <Wordmark className="mb-7 text-xl" />
        {children}
      </main>
    </div>
  );
}

/**
 * The wordmark with a sprig beside it (cream lines, for the dark fields). The sprig is
 * decorative, so the wordmark reads as just "The Draw".
 */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-center gap-1.5 font-display font-bold tracking-[-0.01em] ${className}`}>
      The Draw
      <Drawing name="sprig" className="-mt-1.5 w-[1.15em] rotate-[14deg]" />
    </p>
  );
}

/** One of the drawings: decorative, so hidden from screen readers. The sprig is drawn in cream, for the fields. */
export function Drawing({ name, className = "" }: { name: "tag" | "envelope" | "present" | "sprig"; className?: string }) {
  const size = { tag: [925, 1310], envelope: [1660, 1220], present: [895, 810], sprig: [920, 1420] }[name];
  return (
    <Image
      src={`/drawings/${name}.svg`}
      alt=""
      aria-hidden="true"
      width={size[0]}
      height={size[1]}
      unoptimized
      priority
      className={`pointer-events-none h-auto select-none ${className}`}
    />
  );
}

/**
 * A page title with its kicker. `art` sits top right, beside a title held narrow enough to clear it
 * (the join page's tag, 2026-11-30 mock).
 */
export function Title({ children, kicker, art }: { children: ReactNode; kicker?: string; art?: ReactNode }) {
  return (
    // With a drawing, the header is at least as tall as it, so a short title never lets it overlap the text below.
    <header className={`relative flex flex-col gap-2 ${art ? "min-h-[172px] pt-1.5" : ""}`}>
      {kicker ? <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">{kicker}</p> : null}
      <h1
        className={`font-display text-[40px] font-bold leading-[1.04] tracking-[-0.015em] ${art ? "max-w-[236px]" : ""}`}
      >
        {children}
      </h1>
      {art}
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`surface rounded-2xl border-2 border-ink bg-card p-4 text-ink ${className}`}>{children}</div>;
}

export function Field(props: {
  label: string;
  htmlFor?: string;
  helper?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={props.htmlFor} className="block text-base font-bold">
        {props.label}
      </label>
      {props.helper ? <p className="text-sm text-muted">{props.helper}</p> : null}
      {props.children}
      {props.error ? <ErrorText>{props.error}</ErrorText> : null}
    </div>
  );
}

/** An inline error under a field or form: ink and bold, which reads on every surface. */
export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm font-bold">
      {children}
    </p>
  );
}

/** `warn` is the page's stronger tint, so it stands apart from the field and from white cards. */
export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  const look = tone === "warn" ? "bg-tint" : "bg-card";
  return (
    <div
      role={tone === "warn" ? "alert" : "status"}
      className={`surface rounded-2xl border-2 border-ink p-4 text-[15px] leading-relaxed text-ink ${look}`}
    >
      {children}
    </div>
  );
}

/** A "ticket": label and value rows split by dashed lines, such as when names are drawn. */
export function Facts({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <dl className="surface flex flex-col rounded-2xl border-2 border-ink bg-card px-4 py-1 text-ink">
      {items.map(([label, value], i) => (
        <div
          key={label}
          className={`flex justify-between gap-4 py-3 text-[15px] ${i > 0 ? "border-t-2 border-dashed border-dash" : ""}`}
        >
          <dt className="shrink-0 whitespace-nowrap text-muted">{label}</dt>
          <dd className="text-right font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A section's heading inside a page, below the page's Title. */
export function SectionHeading({ children, size = "lg" }: { children: ReactNode; size?: "lg" | "md" }) {
  return (
    <h2 className={`font-display font-bold leading-[1.1] ${size === "lg" ? "text-[26px]" : "text-[22px]"}`}>{children}</h2>
  );
}

/** A small label above a block of content, such as "At a glance". */
export function Label({ children }: { children: ReactNode }) {
  return <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">{children}</p>;
}

/**
 * Pill chips, such as the giver's vibe line. `tint` is the chips' fill: the page's stronger tint by default,
 * or its quiet tint on draw pages (prod walk, 2026-12-02). Both follow the field (globals.css).
 */
export function Chips({ items, tint = "chip" }: { items: readonly string[]; tint?: "chip" | "quote" }) {
  const fill = tint === "quote" ? "bg-tint-quiet" : "bg-tint";
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item} className={`rounded-full border-2 border-ink px-[13px] py-[7px] text-[15px] font-medium text-ink ${fill}`}>
          {item}
        </span>
      ))}
    </div>
  );
}

/** A quoted answer in a tinted box, its question above it (the worked examples). */
export function Quote({ question, answer }: { question: string; answer: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[10px] bg-tint-quiet px-3 py-2.5">
      <p className="text-[13px] text-tint-label">{question}</p>
      <p className="text-[15px] italic">“{answer}”</p>
    </div>
  );
}

/** Prompt answers as cards: the question small, the answer below it, and an optional note under that. */
export function AnswerList({
  items,
}: {
  items: readonly { key: string; question: string; answer: string; note?: string }[];
}) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.key} className="surface flex flex-col gap-1.5 rounded-2xl border-2 border-ink bg-card p-4 text-ink">
          <p className="text-sm text-muted">{item.question}</p>
          <p className="whitespace-pre-line text-[19px] leading-[1.4]">{item.answer}</p>
          {item.note ? <p className="text-sm text-muted">{item.note}</p> : null}
        </li>
      ))}
    </ul>
  );
}

/** Numbered steps in a ticket, such as the join page's "How it works". The list itself carries the numbers. */
export function Steps({ items }: { items: readonly string[] }) {
  return (
    <ol className="surface flex flex-col rounded-2xl border-2 border-ink bg-card px-4 py-1 text-ink">
      {items.map((item, i) => (
        <li key={item} className={`flex gap-3 py-3.5 text-base leading-normal ${i > 0 ? "border-t-2 border-dashed border-dash" : ""}`}>
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-ink text-sm font-bold"
          >
            {i + 1}
          </span>
          <span className="pt-0.5">{item}</span>
        </li>
      ))}
    </ol>
  );
}

/** A small status chip inside a row, such as "Waiting". */
export function StatusChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-full border-2 border-ink bg-tint px-2 py-px text-xs font-bold uppercase tracking-[0.08em]">
      {children}
    </span>
  );
}

export function Loading() {
  return <p className="animate-pulse text-muted">Loading…</p>;
}
