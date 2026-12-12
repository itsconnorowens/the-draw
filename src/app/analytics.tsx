"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { arrivalEvent, buildEvent, deviceType, handoverFragment, readHandover, type EventName, type EventProps } from "../lib/analytics";
import { parseRef } from "../lib/ref";
import { sendAdsConversion } from "./google-tag";

// Held in memory only: no cookie, no storage. Client navigation keeps it, so one visit's landing, start
// and create join up; a fresh load (a link from an email) starts a new anonymous id.
let distinctId: string | null = null;
let firstRef: string | null = null;
let adopted = false;

/**
 * Take over the id and ref the previous page handed over in the fragment (src/lib/analytics.ts), then
 * remove the fragment from the address bar. Once per page load, before the first event.
 */
function adoptHandover() {
  if (adopted) return;
  adopted = true;
  const handed = readHandover(window.location.hash);
  if (!handed) return;
  distinctId ??= handed.distinctId;
  firstRef ??= handed.ref;
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, "", pathname + search);
}

/** The fragment that carries this visit across a forced full page load, or "" when nothing is counted. */
export function handover(): string {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || typeof window === "undefined") return "";
  adoptHandover();
  distinctId ??= crypto.randomUUID();
  firstRef ??= parseRef(new URLSearchParams(window.location.search).get("ref"));
  return handoverFragment(distinctId, firstRef);
}

/**
 * Send one funnel event (src/lib/analytics.ts). Silent without `NEXT_PUBLIC_POSTHOG_KEY`, so local
 * development and previews stay out of the numbers unless the key is set there. Never throws.
 */
export function track(event: EventName, props: EventProps = {}) {
  sendAdsConversion(event);
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!apiKey || typeof window === "undefined") return;
  try {
    adoptHandover();
    distinctId ??= crypto.randomUUID();
    const { origin, pathname, search } = window.location;
    firstRef ??= parseRef(new URLSearchParams(search).get("ref"));
    const device = deviceType(window.innerWidth, window.matchMedia?.("(pointer: coarse)").matches ?? false);
    const payload = buildEvent({ apiKey, event, distinctId, ref: firstRef, url: { origin, pathname, search }, now: new Date(), props: { device, ...props } });
    if (process.env.NEXT_PUBLIC_POSTHOG_DEBUG === "1") console.info("[posthog]", payload.event, payload.properties);
    fetch("/ingest/i/v0/e/", { method: "POST", body: JSON.stringify(payload), keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  } catch {
    // Analytics never breaks a page.
  }
}

/** A page view on every route, plus the one-shot step a redirect marked in the query. In the root layout. */
export function PageViews() {
  // The path is request-time on dynamic routes: a Suspense boundary keeps the rest of the page static.
  return (
    <Suspense fallback={null}>
      <TrackPath />
    </Suspense>
  );
}

function TrackPath() {
  const pathname = usePathname();
  useEffect(() => {
    track("$pageview");
    const arrived = arrivalEvent(pathname, window.location.search);
    if (arrived) track(arrived);
  }, [pathname]);
  return null;
}
