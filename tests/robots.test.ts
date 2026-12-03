import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";

afterEach(() => vi.unstubAllEnvs());

/**
 * Crawlers may always fetch pages: a crawler that robots.txt shuts out never sees a page's noindex, and
 * Google can then list a leaked private link as a bare URL. While indexing is off, every page says
 * noindex instead (tests/noindex.test.ts), and there is no sitemap.
 */
const CRAWL_NO_SITEMAP = { rules: { userAgent: "*", allow: "/", disallow: "/api/" } };

describe("robots.txt and the sitemap while indexing is off", () => {
  it("lets crawlers in to read each page's noindex, and lists nothing, before the public launch", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "");
    vi.stubEnv("SEARCH_INDEXING", "on");
    expect(robots()).toEqual(CRAWL_NO_SITEMAP);
    expect(sitemap()).toEqual([]);
  });

  it("lists nothing after the public launch until indexing has its own yes", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "on");
    vi.stubEnv("SEARCH_INDEXING", "");
    expect(robots()).toEqual(CRAWL_NO_SITEMAP);
    expect(sitemap()).toEqual([]);
  });
});

describe("robots.txt and the sitemap once indexing is on", () => {
  it("lets crawlers in (private pages say noindex themselves) and lists only the home page", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "on");
    vi.stubEnv("SEARCH_INDEXING", "on");
    vi.stubEnv("APP_URL", "https://example.com");
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: "https://example.com/sitemap.xml",
    });
    expect(sitemap().map((entry) => entry.url)).toEqual(["https://example.com/"]);
  });
});
