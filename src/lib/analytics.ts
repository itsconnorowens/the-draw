import { parseRef } from "./ref";

/**
 * The funnel the Google Search test is read from (starting 2026-12-11, landing on `/?ref=gads`), counted in
 * PostHog. The pattern is Politics School's: a plain POST through our own `/ingest` rewrite, no SDK, no
 * person profiles, no GeoIP, no session replay. Pure, so the masking and the payload are unit-tested.
 *
 * What never leaves the browser: names, emails, answers, and the tokens and join codes in private links.
 * Paths are masked and the query is cut to the `ref` alone before anything is built.
 */
export const EVENTS = [
  "$pageview",
  "start_clicked",
  "exchange_created",
  "join_link_copied",
  "participant_joined",
  "answers_saved",
  "draw_done",
  "reveal_opened",
  // Drop-off on the create form (/start), 2026-12-11. Field names only, never what was typed.
  "start_field_focused",
  "start_field_completed",
  "start_errors_shown",
  "start_left",
  // The optional-settings fold on /start opened, 2026-12-13.
  "start_options_opened",
  // The organizer page's share card, 2026-12-20: `method` is "native" (the share sheet) or "copy" (the
  // join link's Copy box); `result` is "shared", "cancelled", "failed" or "copied". Never the link.
  "share_clicked",
] as const;
export type EventName = (typeof EVENTS)[number];
export type EventProps = Record<string, string | number | boolean>;

/** Each private segment, with the placeholder that replaces the token or code after it. */
const PRIVATE: Record<string, string> = { p: "[token]", o: "[token]", j: "[code]" };

/** `/o/abc123/me` → `/o/[token]/me`. Every route with a secret in it is covered; others pass unchanged. */
export function maskPath(pathname: string): string {
  const parts = pathname.split("/");
  const placeholder = PRIVATE[parts[1] ?? ""];
  if (placeholder && parts.length > 2 && parts[2] !== "") parts[2] = placeholder;
  return parts.join("/");
}

/** The URL as PostHog sees it: origin, masked path, and `?ref=` only when it is a known source. */
export function maskUrl(origin: string, pathname: string, search: string): string {
  const ref = parseRef(new URLSearchParams(search).get("ref"));
  return `${origin}${maskPath(pathname)}${ref ? `?ref=${ref}` : ""}`;
}

/** One-shot steps the server marks on the page it redirects to (`?created=1`, `?joined=1`). */
export function arrivalEvent(pathname: string, search: string): EventName | null {
  const q = new URLSearchParams(search);
  const section = pathname.split("/")[1];
  if (section === "o" && q.get("created") === "1") return "exchange_created";
  if (section === "p" && q.get("joined") === "1") return "participant_joined";
  return null;
}

/**
 * The visit's anonymous id and first `ref`, carried across the one full page load the Google tag's guard
 * forces (the create redirect to `/o/…`, src/app/google-tag.tsx), so the funnel still joins up. It rides
 * in the URL fragment: never sent to a server or in a Referer, and not a cookie or storage. The page that
 * reads it removes it from the address bar at once.
 */
export function handoverFragment(distinctId: string, ref: string | null): string {
  const q = new URLSearchParams({ a: distinctId });
  const known = parseRef(ref);
  if (known) q.set("ref", known);
  return `#${q.toString()}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The id and ref from a handover fragment, or null when the fragment isn't one (anything else is ignored). */
export function readHandover(hash: string): { distinctId: string; ref: string | null } | null {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const a = q.get("a");
  if (!a || !UUID.test(a)) return null;
  return { distinctId: a, ref: parseRef(q.get("ref")) };
}

/**
 * The create form's fields by their `name` attribute: the only field names sent. Anything else (the
 * hidden `ref`, a field added later) goes as "other", so a name can't leak something unexpected.
 */
export const START_FIELDS = [
  "name", "email", "partyDate", "partyTime", "drawDate", "drawTime", "timeZone",
  "budgetMin", "budgetMax", "houseRule", "receiptAsk", "takingPart", "organizerName",
] as const;

export function startField(name: string | null | undefined): string {
  return name && (START_FIELDS as readonly string[]).includes(name) ? name : "other";
}

/** The create form's error keys (src/app/actions/create.ts), sorted and joined; unknown keys dropped. */
const ERROR_KEYS = ["budget", "draw", "email", "form", "name", "organizerName", "party", "timeZone"];
export function errorFields(keys: readonly string[]): string {
  return [...new Set(keys.filter((k) => ERROR_KEYS.includes(k)))].sort().join(",");
}

export type ShareMethod = "native" | "copy";
export type ShareResult = "shared" | "cancelled" | "failed" | "copied";

/**
 * How a share-sheet attempt ended, from what `navigator.share` did: it resolves once the person picked
 * an app, rejects with `AbortError` when they closed the sheet, and rejects with anything else when the
 * browser refused (no user gesture, a blocked frame).
 */
export function shareResult(error: unknown): ShareResult {
  if (error === undefined) return "shared";
  // A DOMException, which some browsers don't make an `Error`, so the name is read directly.
  const name = typeof error === "object" && error !== null && "name" in error ? (error as { name: unknown }).name : null;
  return name === "AbortError" ? "cancelled" : "failed";
}

/** Phone or computer, from the viewport and the pointer: no user agent, no screen size sent. */
export function deviceType(viewportWidth: number, coarsePointer: boolean): "mobile" | "desktop" {
  return viewportWidth < 768 || (coarsePointer && viewportWidth < 1024) ? "mobile" : "desktop";
}

/** A PostHog capture payload: anonymous, no person profile, no GeoIP lookup, no IP. */
export function buildEvent(o: {
  apiKey: string;
  event: EventName;
  distinctId: string;
  ref: string | null;
  url: { origin: string; pathname: string; search: string };
  now: Date;
  props?: EventProps;
}) {
  return {
    api_key: o.apiKey,
    event: o.event,
    distinct_id: o.distinctId,
    timestamp: o.now.toISOString(),
    properties: {
      ...o.props,
      ref: o.ref ?? "none",
      $current_url: maskUrl(o.url.origin, o.url.pathname, o.url.search),
      $pathname: maskPath(o.url.pathname),
      $process_person_profile: false,
      $geoip_disable: true,
      $ip: null,
    },
  };
}
