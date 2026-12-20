"use client";

import { useState } from "react";
import type { EventName } from "../lib/analytics";
import { track } from "./analytics";
import { inputClass, pillButtonClass } from "./ui";

/**
 * A read-only link with a Copy button, for links people need to keep or share. `event` names the funnel
 * step a copy counts as (the join link's); the link itself is never sent.
 */
export function CopyBox({
  label,
  value,
  event,
  onCopied,
}: {
  label: string;
  value: string;
  event?: EventName;
  /** Runs after a successful copy, for a second funnel event (the share card's). */
  onCopied?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-bold">{label}</p>
      <div className="flex gap-2">
        <input
          readOnly
          aria-label={label}
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className={`${inputClass} min-w-0 font-mono text-sm`}
        />
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            if (event) track(event);
            onCopied?.();
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className={`${pillButtonClass} h-[50px] rounded-xl`}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
