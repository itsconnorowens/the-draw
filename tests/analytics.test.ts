import { describe, expect, it } from "vitest";
import { arrivalEvent, buildEvent, handoverFragment, maskPath, maskUrl, readHandover } from "../src/lib/analytics";

describe("the handover across the forced full page load", () => {
  const id = "0b9d6c2e-4a1f-4c3e-9e1a-2f6d8b7c5a41";

  it("round-trips the id and a known ref", () => {
    expect(handoverFragment(id, "gads")).toBe(`#a=${id}&ref=gads`);
    expect(readHandover(`#a=${id}&ref=gads`)).toEqual({ distinctId: id, ref: "gads" });
  });

  it("drops an unknown ref and ignores anything that isn't a handover", () => {
    expect(handoverFragment(id, "evil")).toBe(`#a=${id}`);
    expect(readHandover(`#a=${id}&ref=evil`)).toEqual({ distinctId: id, ref: null });
    expect(readHandover("#a=not-a-uuid")).toBeNull();
    expect(readHandover("#section")).toBeNull();
    expect(readHandover("")).toBeNull();
  });
});

describe("maskPath", () => {
  it("hides the token or code in every private route", () => {
    expect(maskPath("/p/abc123")).toBe("/p/[token]");
    expect(maskPath("/o/abc123")).toBe("/o/[token]");
    expect(maskPath("/o/abc123/me")).toBe("/o/[token]/me");
    expect(maskPath("/j/XYZ9")).toBe("/j/[code]");
    expect(maskPath("/j/XYZ9/join")).toBe("/j/[code]/join");
  });

  it("leaves public routes alone", () => {
    for (const path of ["/", "/start", "/privacy", "/p", "/p/"]) expect(maskPath(path)).toBe(path);
  });
});

describe("maskUrl", () => {
  it("keeps a known ref and drops the rest of the query", () => {
    expect(maskUrl("https://trythedraw.com", "/", "?ref=gads&gclid=xyz")).toBe("https://trythedraw.com/?ref=gads");
    expect(maskUrl("https://trythedraw.com", "/o/secret", "?created=1&mail=failed")).toBe("https://trythedraw.com/o/[token]");
    expect(maskUrl("https://trythedraw.com", "/", "?ref=evil")).toBe("https://trythedraw.com/");
  });
});

describe("arrivalEvent", () => {
  it("reads the server's one-shot markers", () => {
    expect(arrivalEvent("/o/t", "?created=1")).toBe("exchange_created");
    expect(arrivalEvent("/p/t", "?joined=1&mail=failed")).toBe("participant_joined");
    expect(arrivalEvent("/p/t", "?created=1")).toBeNull();
    expect(arrivalEvent("/o/t", "")).toBeNull();
  });
});

describe("buildEvent", () => {
  it("is anonymous and carries no secret from the URL", () => {
    const payload = buildEvent({
      apiKey: "phc_test",
      event: "$pageview",
      distinctId: "id-1",
      ref: "gads",
      url: { origin: "https://trythedraw.com", pathname: "/p/supersecret", search: "?joined=1" },
      now: new Date("2026-12-11T00:00:00Z"),
    });
    expect(JSON.stringify(payload)).not.toContain("supersecret");
    expect(payload.properties).toMatchObject({
      ref: "gads",
      $pathname: "/p/[token]",
      $process_person_profile: false,
      $geoip_disable: true,
      $ip: null,
    });
  });
});
