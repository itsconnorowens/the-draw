/** The request's "now" for the shell. The core never reads a clock; pages pass this in (SPEC.md). */
export function currentTime(): number {
  return Date.now();
}
