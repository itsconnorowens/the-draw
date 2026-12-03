import type { MetadataRoute } from "next";
import { isSearchIndexing } from "../lib/launch";
import { siteUrl } from "../lib/site";

/**
 * Crawlers may always fetch pages, because a crawler that robots.txt shuts out never sees a page's
 * `noindex`, and search engines can then list a leaked private link as a bare URL. What keeps pages out
 * of search is `X-Robots-Tag: noindex` (next.config.ts): on every page until indexing is switched on
 * (src/lib/launch.ts), and on every page but the home page after. The sitemap line appears only then.
 * Private links are never linked from a public page.
 */
export default function robots(): MetadataRoute.Robots {
  const rules = { userAgent: "*", allow: "/", disallow: "/api/" };
  return isSearchIndexing() ? { rules, sitemap: siteUrl("/sitemap.xml") } : { rules };
}
