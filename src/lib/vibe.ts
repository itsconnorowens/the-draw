import type { TapChoice } from "../core/contract";
import { FUNNY_GIFTS_TAP, TAPS } from "../../content/prompts";

/**
 * The giver's vibe line: each tap the recipient answered, as its phrase from the deck, in deck order
 * (the funny-gifts tap last). "Not sure" taps never reach here: the core's giver view leaves them out.
 */
export function vibePhrases(taps: Readonly<Record<string, TapChoice>>): string[] {
  const phrases: string[] = [];
  for (const tap of [...TAPS, FUNNY_GIFTS_TAP]) {
    const choice = taps[tap.id];
    if (choice === "a" || choice === "b") phrases.push(tap.vibe[choice]);
  }
  return phrases;
}
