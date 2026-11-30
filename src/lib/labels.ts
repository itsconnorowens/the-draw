import type { Budget } from "../core/contract";
import type { HouseRule } from "../db/schema";

export function budgetLabel(budget: Budget): string {
  return budget.min === budget.max ? `$${budget.min}` : `$${budget.min}–$${budget.max}`;
}

export const HOUSE_RULES: readonly { value: HouseRule; label: string; helper: string }[] = [
  { value: "sincere", label: "Sincere", helper: "Real gifts people will keep." },
  {
    value: "each-person-says",
    label: "Each person says",
    helper: "Everyone answers whether they like funny gifts.",
  },
  { value: "gag-welcome", label: "Gag gifts welcome", helper: "Anything goes, the sillier the better." },
];

export function houseRuleLabel(rule: HouseRule): string {
  return HOUSE_RULES.find((r) => r.value === rule)?.label ?? "Sincere";
}
