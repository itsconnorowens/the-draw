"use client";

import { Shell, Title, buttonClass } from "./ui";

/** Anything that throws while a page renders or a form submits lands here, not on a blank page. */
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <Shell>
      <div className="flex flex-col gap-[22px]">
        <Title>Something went wrong</Title>
        <p className="text-[17px] leading-normal">It may be your connection, or it may be us. Try again in a moment.</p>
        <button type="button" onClick={() => retry()} className={buttonClass}>
          Try again
        </button>
      </div>
    </Shell>
  );
}
