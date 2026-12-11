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
