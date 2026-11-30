import type { Budget, BudgetProblem } from "./contract";

/** SPEC.md rules 1-3. Implemented by the core implementer (SPEC.md, "Who builds what"). */
export function validateBudget(budget: Budget): BudgetProblem[] {
  void budget;
  throw new Error("not implemented: validateBudget (SPEC.md rules 1-3)");
}
