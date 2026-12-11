import { describe, expect, it } from "vitest";
import { bootstrapScript, clickIdQuery, isPrivatePath, leavingFor, withClickIds } from "../src/lib/google-tag";

const BASE = "https://trythedraw.com/start?ref=gads";

describe("the Google tag never sees a private link", () => {
  it("treats every route with a token or code as private", () => {
    for (const p of ["/o/abc", "/o/abc/edit", "/p/xyz", "/j/CODE"]) expect(isPrivatePath(p)).toBe(true);
    for (const p of ["/", "/start", "/privacy", "/o", "/o/"]) expect(isPrivatePath(p)).toBe(false);
  });

  it("turns the create redirect into exchange_created, pushed before leaving", () => {
    expect(leavingFor("/o/secret123?created=1", BASE)).toEqual({ private: true, event: "exchange_created" });
    expect(leavingFor("/o/secret123?created=1&mail=failed", BASE)).toEqual({ private: true, event: "exchange_created" });
  });

  it("sends nothing to Google for private steps it can't see, but still leaves by full load", () => {
    expect(leavingFor("/p/secret?joined=1", BASE)).toEqual({ private: true, event: null });
    expect(leavingFor("https://trythedraw.com/o/secret", BASE)).toEqual({ private: true, event: null });
  });

  it("lets public moves through", () => {
    expect(leavingFor("/privacy", BASE)).toEqual({ private: false, event: null });
  });
});

describe("click ids reach /start", () => {
  it("keeps gclid, gbraid and wbraid, and drops anything else", () => {
    expect(clickIdQuery("?ref=gads&gclid=Cj0K-abc_1&utm_source=x")).toBe("&gclid=Cj0K-abc_1");
    expect(clickIdQuery("?gbraid=a&wbraid=b")).toBe("&gbraid=a&wbraid=b");
    expect(clickIdQuery("?gclid=<script>")).toBe("");
    expect(clickIdQuery("")).toBe("");
  });

  it("appends to the start link", () => {
    expect(withClickIds("/start?ref=gads", "?ref=gads&gclid=X1")).toBe("/start?ref=gads&gclid=X1");
    expect(withClickIds("/start", "?gclid=X1")).toBe("/start?gclid=X1");
    expect(withClickIds("/start", "?ref=gads")).toBe("/start");
  });
});

describe("Consent Mode", () => {
  it("denies by default in Europe before granting elsewhere", () => {
    const s = bootstrapScript();
    expect(s.indexOf('"region"')).toBeLessThan(s.lastIndexOf("'consent','default'"));
    expect(s).toContain('"GB"');
    expect(s).toContain('"DE"');
  });
});
