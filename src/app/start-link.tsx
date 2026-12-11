"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { parseRef, startPath } from "@/lib/ref";
import { withClickIds } from "../lib/google-tag";
import { track } from "./analytics";

const noSubscription = () => () => {};

/** The page's own `?ref=`, read in the browser so the page around it stays static. */
export function usePageRef(): string {
  return useSyncExternalStore(
    noSubscription,
    () => parseRef(new URLSearchParams(window.location.search).get("ref")) ?? "",
    () => "",
  );
}

/**
 * A link to the create form at `/start` that carries the page's own `?ref=`: the Google Search test lands
 * on `/?ref=gads`, and the exchange started from it should say so.
 */
export function StartLink({ className, children }: { className: string; children: ReactNode }) {
  const ref = usePageRef();
  // Google's click id (`gclid`) rides along to `/start`, so the tag there can tie the visit to the ad.
  const search = useSyncExternalStore(noSubscription, () => window.location.search, () => "");
  return (
    <Link href={withClickIds(startPath(parseRef(ref)), search)} className={className} onClick={() => track("start_clicked")}>
      {children}
    </Link>
  );
}
