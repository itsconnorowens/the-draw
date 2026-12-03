/**
 * The public-launch switch: the Vercel env var `PUBLIC_LAUNCH=on`. It stays off until The Draw has its own
 * domain and its own email sender (CLAUDE.md rule 8, the ADR 023 pilot exception). While it is off, search
 * engines are kept out and nobody is invited to start an exchange of their own. Flipping it needs a
 * redeploy (docs/runbooks/domain-and-email-move.md, last step).
 */
export function isPublicLaunch(env: Record<string, string | undefined> = process.env): boolean {
  return env.PUBLIC_LAUNCH === "on";
}

/**
 * The search-indexing switch: `SEARCH_INDEXING=on`, which counts only while `PUBLIC_LAUNCH=on` too. It is
 * separate because indexing needs more than the domain move: ADR 023 invariant 4 keeps every page out of
 * search, so the home page may be indexed only once Connor has amended that ADR. Until then robots.txt
 * disallows everything, the sitemap is empty and every page says noindex. Flipping it needs a redeploy.
 */
export function isSearchIndexing(env: Record<string, string | undefined> = process.env): boolean {
  return isPublicLaunch(env) && env.SEARCH_INDEXING === "on";
}
