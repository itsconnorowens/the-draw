import { arrivalEvent, maskPath, type EventName } from "./analytics";

/**
 * The Google tag (Google Tag Manager container, for the Google Search ads that start 2026-12-11). Pure
 * rules here; the browser side is src/app/google-tag.tsx.
 *
 * The privacy rule: Google never receives a private link's token or code. Google's tags send the page's
 * full URL, so the tag never runs in a document that holds a private URL:
 * - A page load on a private route (`/o/…`, `/p/…`, `/j/…`) never loads it.
 * - Once it is loaded on a public page, any move to a private route becomes a full page load (a new
 *   document without the tag) before the address bar changes. See `src/app/google-tag.tsx`.
 */
export const GTM_ID = "GTM-N8F7JLB4";

/** A path that carries a secret: `maskPath` (the PostHog masking) changes exactly these. */
export function isPrivatePath(pathname: string): boolean {
  return maskPath(pathname) !== pathname;
}

/**
 * The funnel steps Google Ads may optimise on, pushed to `dataLayer` as `{ event }`. Only steps that happen
 * on a public page, or at the moment of leaving one, can reach Google: `participant_joined` and
 * `draw_done` happen on private pages, where the tag never runs, so they stay PostHog-only.
 */
export const ADS_EVENTS = ["start_clicked", "exchange_created"] as const satisfies readonly EventName[];

export function isAdsEvent(event: EventName): boolean {
  return (ADS_EVENTS as readonly string[]).includes(event);
}

/**
 * A move from a public page to a private one, decided before the address bar changes: the conversion it
 * completes, if any (the create form's redirect to `/o/…?created=1` is `exchange_created`).
 */
export function leavingFor(url: string, base: string): { private: boolean; event: EventName | null } {
  const target = new URL(url, base);
  if (!isPrivatePath(target.pathname)) return { private: false, event: null };
  const event = arrivalEvent(target.pathname, target.search);
  return { private: true, event: event && isAdsEvent(event) ? event : null };
}

/** Google's click ids, which a landing URL carries; kept on the way to `/start`. */
export const CLICK_IDS = ["gclid", "gbraid", "wbraid"] as const;

/** `search`'s click ids, as a query string to append (`&gclid=…`), or "" when there are none. */
export function clickIdQuery(search: string): string {
  const q = new URLSearchParams(search);
  const out = new URLSearchParams();
  for (const k of CLICK_IDS) {
    const v = q.get(k);
    if (v && /^[\w-]{1,512}$/.test(v)) out.set(k, v);
  }
  const s = out.toString();
  return s ? `&${s}` : "";
}

/** `href` with `search`'s click ids added, keeping any query it already has. */
export function withClickIds(href: string, search: string): string {
  const extra = clickIdQuery(search);
  if (!extra) return href;
  return href.includes("?") ? `${href}${extra}` : `${href}?${extra.slice(1)}`;
}

/**
 * European visitors (EEA, UK, Switzerland) start with every consent type denied (Consent Mode v2), so the
 * tag sets no cookies for them and sends only cookieless pings. Everyone else defaults to granted.
 */
export const CONSENT_DENIED_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT",
  "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
] as const;

/** The inline script that runs before gtm.js: the dataLayer, Consent Mode defaults, and `gtag('js')`. */
export function bootstrapScript(): string {
  const denied = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" };
  const granted = { ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted", analytics_storage: "granted" };
  return [
    "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}",
    `gtag('consent','default',${JSON.stringify({ ...denied, region: CONSENT_DENIED_REGIONS, wait_for_update: 500 })});`,
    `gtag('consent','default',${JSON.stringify(granted)});`,
    "gtag('js',new Date());",
    // GTM's own start event: its Page View / All Pages triggers wait for it (the supplied snippet left it out).
    "dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});",
  ].join("");
}
