import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("robots.txt and the sitemap before the public launch", () => {
  it("asks every crawler to stay out, and lists nothing", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "");
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(sitemap()).toEqual([]);
  });
});

describe("robots.txt and the sitemap after the public launch", () => {
  it("lets crawlers in (private pages say noindex themselves) and lists only the home page", () => {
    vi.stubEnv("PUBLIC_LAUNCH", "on");
    vi.stubEnv("APP_URL", "https://example.com");
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: "https://example.com/sitemap.xml",
    });
    expect(sitemap().map((entry) => entry.url)).toEqual(["https://example.com/"]);
  });
});
