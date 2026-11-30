/** An absolute URL on this deployment, for links in emails. */
export function siteUrl(path: string): string {
  const env = process.env;
  const base =
    env.APP_URL ??
    (env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
      : env.VERCEL_URL
        ? `https://${env.VERCEL_URL}`
        : "http://localhost:3000");
  return new URL(path, base).toString();
}
