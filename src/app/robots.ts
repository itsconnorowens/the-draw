import type { MetadataRoute } from "next";
import { isSearchIndexing } from "../lib/launch";
import { siteUrl } from "../lib/site";

/**
 * Until indexing is switched on (src/lib/launch.ts), crawlers are asked to stay out entirely. After that,
 * they may crawl: every page but the home page sends `X-Robots-Tag: noindex` (next.config.ts), and
 * crawlers have to be able to fetch a private page to see that, so nothing else is disallowed. Private
 * links are never linked from a public page.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isSearchIndexing()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: siteUrl("/sitemap.xml"),
  };
}
