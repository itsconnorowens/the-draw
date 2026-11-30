import { describe, expect, it } from "vitest";
import { parseAnswers } from "../src/lib/answers";

describe("parseAnswers keeps what the deck allows and drops the rest", () => {
  it("keeps known taps with known choices", () => {
    const a = parseAnswers(
      { taps: { "keep-or-do": "a", snack: "not-sure", saturday: "c", bogus: "a" }, prompts: [] },
      { funnyTap: false },
    );
    expect(a.taps).toEqual({ "keep-or-do": "a", snack: "not-sure" });
  });

  it("keeps the funny-gifts tap only when the house rule asks for it", () => {
    const raw = { taps: { "funny-gifts": "b" }, prompts: [] };
    expect(parseAnswers(raw, { funnyTap: false }).taps).toEqual({});
    expect(parseAnswers(raw, { funnyTap: true }).taps).toEqual({ "funny-gifts": "b" });
  });

  it("keeps at most two known, distinct prompts, trimmed and capped at 280 characters", () => {
    const a = parseAnswers(
      {
        taps: {},
        prompts: [
          { promptId: "nope", text: "x" },
          { promptId: "rough-day", text: "  chips  " },
          { promptId: "rough-day", text: "again" },
          { promptId: "lost-track", text: "y".repeat(400) },
          { promptId: "day-out", text: "third" },
        ],
      },
      { funnyTap: false },
    );
    expect(a.prompts).toEqual([
      { promptId: "rough-day", text: "chips" },
      { promptId: "lost-track", text: "y".repeat(280) },
    ]);
  });

  it("drops prompts whose answer is blank", () => {
    const a = parseAnswers({ taps: {}, prompts: [{ promptId: "rough-day", text: "   " }] }, { funnyTap: false });
    expect(a.prompts).toEqual([]);
  });

  it("trims and caps the closing fields", () => {
    const a = parseAnswers(
      { taps: {}, prompts: [], pleaseNo: "   ", oneWish: `  ${"w".repeat(200)}` },
      { funnyTap: false },
    );
    expect(a.pleaseNo).toBe("");
    expect(a.oneWish).toBe("w".repeat(140));
  });

  it("counts a line break as one character, as the browser does, so a full answer isn't cut short", () => {
    const typed = `${"a".repeat(139)}\r\n${"b".repeat(140)}`; // 280 in the browser, 281 as posted
    const a = parseAnswers({ taps: {}, prompts: [{ promptId: "rough-day", text: typed }] }, { funnyTap: false });
    expect(a.prompts[0].text).toBe(`${"a".repeat(139)}\n${"b".repeat(140)}`);
  });

  it("never cuts an emoji in half (Postgres rejects half an emoji in JSON)", () => {
    const a = parseAnswers(
      { taps: {}, prompts: [], pleaseNo: `${"x".repeat(199)}🎁🎁` },
      { funnyTap: false },
    );
    expect(a.pleaseNo).toBe(`${"x".repeat(199)}🎁`);
    expect(JSON.stringify(a.pleaseNo)).not.toMatch(/\\ud83c"/);
  });

  it("turns junk into empty answers instead of throwing", () => {
    const empty = { taps: {}, prompts: [], pleaseNo: "", oneWish: "" };
    expect(parseAnswers(null, { funnyTap: false })).toEqual(empty);
    expect(parseAnswers("x", { funnyTap: false })).toEqual(empty);
    expect(parseAnswers({ taps: [], prompts: "no" }, { funnyTap: false })).toEqual(empty);
  });
});
