import { describe, expect, it } from "vitest";
import { NAME_CARD, REVEAL_TIMING, nameCardTop, stageTwoDelay } from "../src/app/reveal-timing";

describe("the opening's clock", () => {
  it("matches the prototype: stage 2 at 420ms, stage 3 at 1700ms, a 200ms crossfade", () => {
    expect(REVEAL_TIMING.settle).toBe(420);
    expect(REVEAL_TIMING.settle + REVEAL_TIMING.hold).toBe(1700);
    expect(REVEAL_TIMING.fade).toBe(200);
    // The giver page's header ends at 160 + 360ms and its sheet at 520ms; the plain page comes after both.
    expect(REVEAL_TIMING.open).toBeGreaterThanOrEqual(Math.max(160 + 360, 520));
  });

  it("starts stage 2 at 420ms after the tap when the name comes back sooner", () => {
    expect(stageTwoDelay(1000, 1000 + 120)).toBe(300);
    expect(stageTwoDelay(1000, 1000)).toBe(420);
  });

  it("starts stage 2 the moment the name arrives when the open is slow, so the envelope holds until then", () => {
    expect(stageTwoDelay(1000, 1000 + 420)).toBe(0);
    expect(stageTwoDelay(1000, 1000 + 2600)).toBe(0);
  });
});

describe("the name card's place", () => {
  const oneLine = NAME_CARD.size * NAME_CARD.lineHeight;

  it("is the mock's 130px down the envelope for a name on one 56px line", () => {
    expect(nameCardTop(oneLine)).toBeCloseTo(130);
  });

  it("moves up by a wrapped name's extra line, so the card's bottom edge stays where the mock's is", () => {
    expect(nameCardTop(2 * oneLine)).toBeCloseTo(130 - oneLine);
    const bottom = (nameHeight: number) => nameCardTop(nameHeight) + nameHeight;
    expect(bottom(2 * oneLine)).toBeCloseTo(bottom(oneLine));
    expect(bottom(30 * NAME_CARD.lineHeight)).toBeCloseTo(bottom(oneLine));
  });
});
