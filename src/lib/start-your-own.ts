import { isPublicLaunch } from "./launch";
import { startPath, type Ref } from "./ref";
import { siteUrl } from "./site";

/** The three places a participant is invited to start their own exchange (`content/growth.ts`). */
export type StartYourOwnRef = Extract<Ref, "allset" | "giver" | "email">;

/**
 * The absolute "Start your own exchange" link for one placement, carrying where it came from, or null
 * while the launch switch is off. Null hides the placement: pages render nothing and emails add no line.
 */
export function startYourOwnUrl(ref: StartYourOwnRef, env: Record<string, string | undefined> = process.env): string | null {
  return isPublicLaunch(env) ? siteUrl(startPath(ref)) : null;
}
