import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";

afterEach(() => vi.unstubAllEnvs());

const STAY_OUT = { rules: { userAgent: "*", disallow: "/" } };

describe("robots.txt and the sitemap while indexing is off", () => {
  it("asks every crawler to stay out, and lists nothing, before the public launch", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "");
    vi.stubEnv("SEARCH_INDEXING", "on");
    expect(robots()).toEqual(STAY_OUT);
    expect(sitemap()).toEqual([]);
  });

  it("still keeps crawlers out after the public launch until indexing has its own yes", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "on");
    vi.stubEnv("SEARCH_INDEXING", "");
    expect(robots()).toEqual(STAY_OUT);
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
