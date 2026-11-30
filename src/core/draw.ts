import type { DrawInput, DrawResult } from "./contract";

/** SPEC.md rules 21-33. Implemented by the core implementer (SPEC.md, "Who builds what"). */
export function draw(input: DrawInput): DrawResult {
  void input;
  throw new Error("not implemented: draw (SPEC.md rules 21-33)");
}
