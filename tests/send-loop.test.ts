import { describe, expect, it } from "vitest";
import { sendToEach, type SendDeps } from "../src/lib/send-loop";

type Outcome = Awaited<ReturnType<SendDeps["send"]>>;

/** Fake claims and a scripted send, recording what happened. */
function fakes(script: Record<string, Outcome | "throw">, taken: string[] = []) {
  const claims = new Set(taken);
  const sent: string[] = [];
  const deps: SendDeps = {
    claim: async (id, what) => {
      const key = `${id}:${what}`;
      if (claims.has(key)) return false;
      claims.add(key);
      return true;
    },
    release: async (id, what) => {
      claims.delete(`${id}:${what}`);
    },
    send: async (person) => {
      const outcome = script[person.id] ?? "sent";
      if (outcome === "throw") throw new Error("neon fetch failed");
      sent.push(person.id);
      return outcome;
    },
  };
  return { deps, claims, sent };
}

const people = ["a", "b", "c"].map((id) => ({ id, name: id, email: `${id}@x.test` }));

describe("sendToEach", () => {
  it("claims each person before sending and keeps the claim when it went", async () => {
    const f = fakes({});
    expect(await sendToEach(people, "reveal", f.deps)).toEqual({ sent: 3, notSent: 0, capped: false });
    expect([...f.claims].sort()).toEqual(["a:reveal", "b:reveal", "c:reveal"]);
  });

  it("skips someone already claimed", async () => {
    const f = fakes({}, ["b:reveal"]);
    expect(await sendToEach(people, "reveal", f.deps)).toEqual({ sent: 2, notSent: 0, capped: false });
    expect(f.sent).toEqual(["a", "c"]);
  });

  it("gives the claim back when refused, and stops at the cap", async () => {
    const f = fakes({ a: "failed", b: "capped" });
    expect(await sendToEach(people, "reveal", f.deps)).toEqual({ sent: 0, notSent: 3, capped: true });
    expect(f.claims.size).toBe(0);
    expect(f.sent).toEqual(["a", "b"]); // c is never tried once the cap is hit
  });

  it("a throw before the email goes gives the claim back and counts the person as not sent", async () => {
    const f = fakes({ b: "throw" });
    expect(await sendToEach(people, "reveal", f.deps)).toEqual({ sent: 2, notSent: 1, capped: false });
    expect(f.claims.has("b:reveal")).toBe(false);
  });

  it("claims the reminder together with a reveal that carries it, and releases both when refused", async () => {
    const f = fakes({ b: "failed" });
    await sendToEach(people, "reveal", f.deps, { alsoClaim: "reminder" });
    expect([...f.claims].sort()).toEqual(["a:reminder", "a:reveal", "c:reminder", "c:reveal"]);
  });
});
