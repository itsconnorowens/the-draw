/**
 * The public-launch switch: the Vercel env var `PUBLIC_LAUNCH=on`. It stays off until The Draw has its own
 * domain and its own email sender (CLAUDE.md rule 8, the ADR 023 pilot exception). While it is off, search
 * engines are kept out and nobody is invited to start an exchange of their own. Flipping it needs a
 * redeploy (docs/runbooks/domain-and-email-move.md, last step).
 */
export function isPublicLaunch(env: Record<string, string | undefined> = process.env): boolean {
  return env.PUBLIC_LAUNCH === "on";
}
