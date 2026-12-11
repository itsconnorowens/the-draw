"use client";

import Script from "next/script";
import { useSyncExternalStore } from "react";
import { type EventName } from "../lib/analytics";
import { handover } from "./analytics";
import { bootstrapScript, CONVERSIONS, GOOGLE_TAG_ID, isPrivatePath, leavingFor } from "../lib/google-tag";

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void };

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
          // The full load would drop PostHog's in-memory id and ref: hand them over in the fragment.
          const target = String(url);
          const go = () => window.location.assign(target.includes("#") ? target : target + handover());
          const gtag = (window as GtagWindow).gtag;
          const sendTo = leaving.event ? CONVERSIONS[leaving.event] : undefined;
          if (sendTo && gtag) {
            let done = false;
            const once = () => {
              if (!done) {
                done = true;
                go();
              }
            };
            gtag("event", "conversion", { send_to: sendTo, event_callback: once, event_timeout: 1500 });
            setTimeout(once, 1500);
          } else go();
          return;
        }
      }
      original(data, unused, url);
    };
  }
}

/**
 * Fire a step's Ads conversion, only on a public page with the tag loaded. Called from `track()`;
 * `exchange_created` fires from the navigation guard instead, since it happens as a public page is left.
 */
export function sendAdsConversion(event: EventName) {
  if (typeof window === "undefined" || event === "exchange_created" || !shouldLoad()) return;
  const sendTo = CONVERSIONS[event];
  const gtag = (window as GtagWindow).gtag;
  if (!sendTo || !gtag || isPrivatePath(window.location.pathname)) return;
  gtag("event", "conversion", { send_to: sendTo });
}

const noSubscription = () => () => {};

/** The Google tag, in the root layout. Renders nothing on the server or on a private route. */
export function GoogleTag() {
  const load = useSyncExternalStore(noSubscription, shouldLoad, () => false);
  if (!load) return null;
  guardPrivateNavigation();
  return (
    <>
      <Script id="gtag-bootstrap" strategy="afterInteractive">
        {bootstrapScript()}
      </Script>
      <Script id="gtag" strategy="afterInteractive" src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`} />
    </>
  );
}
