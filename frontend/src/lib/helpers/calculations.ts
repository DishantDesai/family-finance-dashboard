import { monthsUntil } from "./dates";

export function savingsRate(income: number, expenses: number): number {
  if (income <= 0) return 0;
  return ((income - expenses) / income) * 100;
}

export function requiredMonthlySavings(
  target: number,
  saved: number,
  targetDate?: string | Date
): number {
  const remaining = Math.max(0, target - saved);
  const months = targetDate ? monthsUntil(targetDate) : 12;
  return remaining / months;
}

export function progressPct(saved: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, (saved / target) * 100);
}

export function budgetUtilizationPct(actual: number, budget: number): number {
  if (budget <= 0) return 0;
  return (actual / budget) * 100;
}

export function budgetStatus(pct: number): "safe" | "warning" | "over" {
  if (pct >= 100) return "over";
  if (pct >= 85) return "warning";
  return "safe";
}

export function categoryBudgetStatus(pct: number): "safe" | "warning" | "over" {
  if (pct >= 100) return "over";
  if (pct >= 90) return "warning";
  return "safe";
}
