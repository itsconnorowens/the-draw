"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { arrivalEvent, buildEvent, deviceType, handoverFragment, maskPath, readHandover, type EventName, type EventProps } from "../lib/analytics";
import { parseRef } from "../lib/ref";
import { sendAdsConversion } from "./google-tag";

// Held in memory only: no cookie, no storage. Client navigation keeps it, so one visit's landing, start
// and create join up; a fresh load (a link from an email) starts a new anonymous id.
let distinctId: string | null = null;
let firstRef: string | null = null;
let adopted = false;

/**
 * The exchange the current page belongs to (src/lib/exchange-key.ts), set by `<ExchangeKey>` on every
 * page with a token or join code in its path. Events on those pages wait for it, briefly: the page's own
 * content streams in after the layout, and the layout's page view and arrival events fire first.
 */
let currentKey: string | null = null;
let waiting: { event: EventName; props: EventProps; at: Date; pathname: string; search: string }[] = [];
let waitTimer: ReturnType<typeof setTimeout> | null = null;
const KEY_WAIT_MS = 3000;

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
  const { pathname, search } = window.location;
  if (maskPath(pathname) !== pathname && currentKey === null) {
    // An exchange page whose key hasn't arrived yet: hold the event until it does, or send it without.
    waiting.push({ event, props, at: new Date(), pathname, search });
    waitTimer ??= setTimeout(flushWaiting, KEY_WAIT_MS);
    return;
  }
  send(apiKey, event, props, new Date(), pathname, search);
}

function flushWaiting() {
  if (waitTimer) clearTimeout(waitTimer);
  waitTimer = null;
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const held = waiting;
  waiting = [];
  // A held event takes the key only if it came from the page the key belongs to.
  const here = window.location.pathname;
  if (apiKey) for (const w of held) send(apiKey, w.event, w.props, w.at, w.pathname, w.search, w.pathname === here);
}

/** Marks the page as belonging to one exchange, for its events. Rendered by exchange pages only. */
export function ExchangeKey({ value }: { value: string }) {
  useEffect(() => {
    currentKey = value;
    flushWaiting();
    return () => {
      if (currentKey === value) currentKey = null;
    };
  }, [value]);
  return null;
}

function send(apiKey: string, event: EventName, props: EventProps, at: Date, pathname: string, search: string, sameExchange = true) {
  try {
    adoptHandover();
    distinctId ??= crypto.randomUUID();
    const { origin } = window.location;
    firstRef ??= parseRef(new URLSearchParams(search).get("ref"));
    const device = deviceType(window.innerWidth, window.matchMedia?.("(pointer: coarse)").matches ?? false);
    // The key only ever goes on an exchange page's events, never on a public page's.
    const keyed: EventProps = sameExchange && maskPath(pathname) !== pathname && currentKey !== null ? { exchange: currentKey } : {};
    const payload = buildEvent({ apiKey, event, distinctId, ref: firstRef, url: { origin, pathname, search }, now: at, props: { device, ...props, ...keyed } });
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
