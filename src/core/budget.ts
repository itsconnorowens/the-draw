import type { Budget, BudgetProblem } from "./contract";

/** SPEC.md rules 1-3. Whole dollars, US dollars, in the pilot. */
export function validateBudget(budget: Budget): BudgetProblem[] {
  const { min, max } = budget;
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return ["not-a-number"];
  }

  const problems: BudgetProblem[] = [];
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    problems.push("not-whole-dollars");
  }
  if (min < 0 || max < 0) {
    problems.push("negative");
  }
  if (min > max) {
    problems.push("min-above-max");
  }
  return problems;
}
