"use client";

import { Shell, Title, buttonClass } from "./ui";

/** Anything that throws while a page renders or a form submits lands here, not on a blank page. */
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <Shell>
      <Title>Something went wrong</Title>
      <p className="mt-3 text-[17px] leading-relaxed text-muted">
        It may be your connection, or it may be us. Try again in a moment.
      </p>
      <button type="button" onClick={() => retry()} className={`${buttonClass} mt-6`}>
        Try again
      </button>
    </Shell>
  );
}
