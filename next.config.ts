import type { NextConfig } from "next";
import { isPublicLaunch } from "./src/lib/launch";

/**
 * Which paths get `X-Robots-Tag: noindex`. Before the public launch, every one. After it, every one but
 * the home page, robots.txt and the sitemap (the questionnaire page joins them later). Read at build time,
 * so flipping PUBLIC_LAUNCH needs a redeploy.
 */
const NOINDEX_SOURCE = isPublicLaunch() ? "/:path((?!robots\\.txt$|sitemap\\.xml$).+)" : "/:path*";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Private links live in URLs: never leak them as a referrer, and keep every private page out of search.
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      { source: NOINDEX_SOURCE, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
