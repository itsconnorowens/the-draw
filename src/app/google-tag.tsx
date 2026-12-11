"use client";

import Script from "next/script";
import { useSyncExternalStore } from "react";
import { type EventName } from "../lib/analytics";
import { bootstrapScript, GTM_ID, isAdsEvent, isPrivatePath, leavingFor } from "../lib/google-tag";

type DataLayerWindow = Window & { dataLayer?: Record<string, unknown>[] };

/**
 * On only in production (or with `NEXT_PUBLIC_GTM=1` for a local check), so previews and development
 * never send Google a conversion.
 */
const ENABLED = process.env.NEXT_PUBLIC_VERCEL_ENV === "production" || process.env.NEXT_PUBLIC_GTM === "1";

// Decided once per document, at its first load: a document that started on a private route never gets the
// tag, even after it moves to a public page (Back would bring the private URL back into it).
let decided: boolean | null = null;
function shouldLoad(): boolean {
  decided ??= ENABLED && !isPrivatePath(window.location.pathname);
  return decided;
}

let guarded = false;
/**
 * Before the address bar can show a private URL in a document with the tag, turn the move into a full page
 * load. Next's router changes the URL through `history.pushState`/`replaceState`, so those are wrapped;
 * the tag's own history listener wraps them later and so sees only the public URL. If the move completes
 * a conversion (the create form's redirect), it is pushed first, while the URL is still public.
 */
function guardPrivateNavigation() {
  if (guarded) return;
  guarded = true;
  for (const method of ["pushState", "replaceState"] as const) {
    const original = window.history[method].bind(window.history);
    window.history[method] = (data: unknown, unused: string, url?: string | URL | null) => {
      if (url != null) {
        const leaving = leavingFor(String(url), window.location.href);
        if (leaving.private) {
          const go = () => window.location.assign(String(url));
          const dl = (window as DataLayerWindow).dataLayer;
          if (leaving.event && dl) {
            let done = false;
            const once = () => {
              if (!done) {
                done = true;
                go();
              }
            };
            dl.push({ event: leaving.event, eventCallback: once, eventTimeout: 1500 });
            setTimeout(once, 1500);
          } else go();
          return;
        }
      }
      original(data, unused, url);
    };
  }
}

/** Mirror a funnel step to Google, only on a public page with the tag loaded. Called from `track()`. */
export function pushAdsEvent(event: EventName) {
  if (typeof window === "undefined" || !isAdsEvent(event) || !shouldLoad()) return;
  if (isPrivatePath(window.location.pathname)) return;
  ((window as DataLayerWindow).dataLayer ??= []).push({ event });
}

const noSubscription = () => () => {};

/** The Google tag, in the root layout. Renders nothing on the server or on a private route. */
export function GoogleTag() {
  const load = useSyncExternalStore(noSubscription, shouldLoad, () => false);
  if (!load) return null;
  guardPrivateNavigation();
  return (
    <>
      <Script id="gtm-bootstrap" strategy="afterInteractive">
        {bootstrapScript()}
      </Script>
      <Script id="gtm" strategy="afterInteractive" src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} />
    </>
  );
}
