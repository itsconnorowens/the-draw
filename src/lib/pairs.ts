/** An exclusion pair with the smaller id first, so the same two people are always stored as one row. */
export function orderedPair(x: string, y: string): { a: string; b: string } {
  return x < y ? { a: x, b: y } : { a: y, b: x };
}
