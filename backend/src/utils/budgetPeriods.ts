import type { BudgetPeriod } from "../config/constants";

/** "2026-05" → ["2026-01", "2026-02", …, "2026-05"]: the calendar year so far. */
export function yearMonthsThrough(month: string): string[] {
  const year = month.slice(0, 4);
  const last = parseInt(month.slice(5, 7), 10);
  return Array.from({ length: last }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
}

/** A budget's period, treating budgets saved before FFD-54 (no field) as monthly. */
export function periodOf(budget: { period?: BudgetPeriod | null }): BudgetPeriod {
  return budget.period === "yearly" ? "yearly" : "monthly";
}

/**
 * Per-month actuals for one category, as a yearly budget sees them: a running total that starts
 * over each January. Months must be in order.
 */
export function runningYearTotals(months: string[], actualFor: (month: string) => number): number[] {
  let year = "";
  let total = 0;
  return months.map((m) => {
    if (m.slice(0, 4) !== year) {
      year = m.slice(0, 4);
      total = 0;
    }
    total += actualFor(m);
    return total;
  });
}
