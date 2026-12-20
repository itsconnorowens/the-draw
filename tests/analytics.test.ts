import { describe, expect, it } from "vitest";
import { arrivalEvent, buildEvent, deviceType, errorFields, handoverFragment, maskPath, maskUrl, readHandover, startField } from "../src/lib/analytics";

describe("the create form's drop-off events stay anonymous", () => {
  it("sends only known field names", () => {
    expect(startField("email")).toBe("email");
    expect(startField("organizerName")).toBe("organizerName");
    expect(startField("ref")).toBe("other");
    expect(startField("connor@example.com")).toBe("other");
    expect(startField(undefined)).toBe("other");
  });

  it("lists error fields sorted, once, known keys only", () => {
    expect(errorFields(["party", "email", "party", "whatever"])).toBe("email,party");
    expect(errorFields([])).toBe("");
  });

  it("tells phones from computers", () => {
    expect(deviceType(390, true)).toBe("mobile");
    expect(deviceType(820, true)).toBe("mobile");
    expect(deviceType(1440, false)).toBe("desktop");
    expect(deviceType(900, false)).toBe("desktop");
  });
});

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

describe("the exchange key ties one exchange's events together", () => {
  it("is stable, opaque, and shares nothing with the id it comes from", async () => {
    const { exchangeKey } = await import("../src/lib/exchange-key");
    const id = "Zk3pQ9xV2mL8rT4w";
    expect(exchangeKey(id)).toBe(exchangeKey(id));
    expect(exchangeKey(id)).toMatch(/^x[0-9a-f]{12}$/);
    expect(exchangeKey(id)).not.toContain(id);
    expect(exchangeKey("another")).not.toBe(exchangeKey(id));
  });

  it("never reaches Google's tag", async () => {
    const { CONVERSIONS } = await import("../src/lib/google-tag");
    expect(Object.values(CONVERSIONS).join(" ")).not.toMatch(/exchange/);
  });
});

describe("the share card's events", () => {
  it("tells a share from a closed sheet from a refusal", async () => {
    const { shareResult } = await import("../src/lib/analytics");
    expect(shareResult(undefined)).toBe("shared");
    expect(shareResult(Object.assign(new Error("closed"), { name: "AbortError" }))).toBe("cancelled");
    expect(shareResult({ name: "AbortError" })).toBe("cancelled");
    expect(shareResult(Object.assign(new Error("no gesture"), { name: "NotAllowedError" }))).toBe("failed");
    expect(shareResult(null)).toBe("failed");
  });

  it("never reaches Google's tag", async () => {
    const { CONVERSIONS } = await import("../src/lib/google-tag");
    expect(Object.keys(CONVERSIONS)).not.toContain("share_clicked");
  });
});
