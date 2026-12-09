import type { Budget } from "../core/contract";
import type { HouseRule } from "../db/schema";

export function budgetLabel(budget: Budget): string {
  return budget.min === budget.max ? `$${budget.min}` : `$${budget.min}–$${budget.max}`;
}

export const HOUSE_RULES: readonly { value: HouseRule; label: string; helper: string }[] = [
  { value: "sincere", label: "Sincere only please", helper: "Real gifts people will keep." },
  {
    value: "each-person-says",
    label: "Recipient's preference",
    helper: "Everyone answers whether they like funny gifts.",
  },
  { value: "gag-welcome", label: "Anything goes", helper: "Gag gifts welcome, the sillier the better." },
];

export function houseRuleLabel(rule: HouseRule): string {
  return HOUSE_RULES.find((r) => r.value === rule)?.label ?? "Sincere only please";
}
