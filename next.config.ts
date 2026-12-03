import type { NextConfig } from "next";
import { isSearchIndexing } from "./src/lib/launch";

/**
 * Which paths get `X-Robots-Tag: noindex`. Until indexing is switched on (src/lib/launch.ts), every one.
 * After that, every one but the home page, robots.txt and the sitemap (the questionnaire page joins them
 * later). Read at build time, so flipping either switch needs a redeploy.
 */
const NOINDEX_SOURCE = isSearchIndexing() ? "/:path((?!robots\\.txt$|sitemap\\.xml$).+)" : "/:path*";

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
