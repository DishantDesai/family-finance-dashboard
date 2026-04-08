import { monthShortLabel } from "./dates";
import { COLORS } from "../constants/tokens";

export interface RechartsDataPoint {
  [key: string]: string | number;
}

export function transformMonthlyIncomeExpense(
  months: string[],
  incomeData: Array<{ _id: { month: string; owner: string }; total: number }>,
  expenseData: Array<{ _id: string; total: number }>
): RechartsDataPoint[] {
  const incomeByMonthOwner = new Map<string, number>();
  incomeData.forEach((d) => {
    incomeByMonthOwner.set(`${d._id.month}_${d._id.owner}`, d.total);
  });

  const expenseByMonth = new Map<string, number>();
  expenseData.forEach((d) => {
    expenseByMonth.set(d._id, d.total);
  });

  return months.map((m) => ({
    month: monthShortLabel(m),
    "Dishant Income": incomeByMonthOwner.get(`${m}_Dishant`) ?? 0,
    "Jhanvi Income": incomeByMonthOwner.get(`${m}_Jhanvi`) ?? 0,
    Expenses: expenseByMonth.get(m) ?? 0,
  }));
}

export function transformExpenseByCategory(
  categories: Array<{ categoryName: string; categoryColor: string; total: number }>
): Array<{ name: string; value: number; fill: string }> {
  return categories.map((c, i) => ({
    name: c.categoryName,
    value: c.total,
    fill: c.categoryColor || COLORS.chartPalette[i % COLORS.chartPalette.length],
  }));
}

export function transformPortfolioHistory(
  history: Array<{ _id: string; total: number }>
): RechartsDataPoint[] {
  return history.map((h) => ({
    month: monthShortLabel(h._id),
    Portfolio: h.total,
  }));
}

export function transformGoalsForRadial(
  goals: Array<{ name: string; savedAmount: number; targetAmount: number; color: string }>
): Array<{ name: string; value: number; fill: string }> {
  return goals.map((g, i) => ({
    name: g.name,
    value: Math.min(100, (g.savedAmount / g.targetAmount) * 100),
    fill: g.color || COLORS.chartPalette[i % COLORS.chartPalette.length],
  }));
}
