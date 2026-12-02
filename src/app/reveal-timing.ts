/**
 * The opening's clock, from the RevealMotion prototype's renderVals (Connor approved, 2026-12-01). Pure,
 * so the rules are unit-tested; reveal-gate.tsx plays it.
 */
export const REVEAL_TIMING = {
  /** Stage 1: the words clear and the envelope settles. Stage 2 never starts sooner than this after the tap. */
  settle: 420,
  /** Stage 2 to stage 3: the name card rises (620ms) and holds. 1700 - 420 in the prototype. */
  hold: 1280,
  /** Stage 3 to the plain giver page: the header fades in after 160ms over 360ms; the sheet slides 520ms. */
  open: 540,
  /** Reduced motion: one crossfade. */
  fade: 200,
} as const;

/**
 * How long after `now` stage 2 starts, given when the viewer tapped: at `settle` after the tap, or as soon
 * as the name has arrived (now), whichever is later. A slow open holds the envelope; it never cuts stage 1.
 */
export function stageTwoDelay(tapAt: number, now: number): number {
  return Math.max(0, tapAt + REVEAL_TIMING.settle - now);
}

/**
 * The name card in the mock: the name in 56px Corben on one 1.05 line, the card 130px down the envelope's
 * box before it rises. In the build the name shrinks (in 2px steps, not below 16px) until no word is wider
 * than the card, and wraps between words; a word too long even at 16px breaks where it must.
 */
export const NAME_CARD = { size: 56, minSize: 16, step: 2, lineHeight: 1.05, top: 130 } as const;

/**
 * Where the card sits before it rises, given the name's rendered height: the mock's 130px for one line at
 * 56px, and higher by however much taller the name runs (lower when it's shorter). Its bottom edge then
 * stays where the mock's is: hidden behind the envelope before the rise, just behind its top edge after.
 */
export function nameCardTop(nameHeight: number): number {
  return NAME_CARD.top - (nameHeight - NAME_CARD.size * NAME_CARD.lineHeight);
}
