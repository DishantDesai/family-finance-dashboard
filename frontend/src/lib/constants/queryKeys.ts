import type { Owner, IncomeType, AccountType, GoalStatus } from "./enums";

export const QUERY_KEYS = {
  dashboard: (month: string) => ["dashboard", "summary", month] as const,

  expenses: (month?: string, owner?: Owner | "all", categoryId?: string) =>
    ["expenses", { month, owner, categoryId }] as const,
  expensesMonthlyTotals: (month: string) => ["expenses", "monthly-totals", month] as const,

  income: (month?: string, owner?: Owner | "all", type?: IncomeType | "all") =>
    ["income", { month, owner, type }] as const,
  incomeSources: () => ["income", "sources"] as const,

  investments: (accountType?: AccountType | "all", fromMonth?: string, toMonth?: string) =>
    ["investments", { accountType, fromMonth, toMonth }] as const,
  investmentSummary: () => ["investments", "summary"] as const,

  goals: (status?: GoalStatus | "all") => ["goals", { status }] as const,

  budgets: (month?: string) => ["budgets", { month }] as const,
  budgetStatus: (month: string) => ["budgets", "status", month] as const,
  monthlyBudget: (month: string) => ["budgets", "monthly", month] as const,

  categories: () => ["categories"] as const,

  aiInsightHistory: () => ["ai", "insights", "history"] as const,
  aiInsight: (month: string) => ["ai", "insights", month] as const,
} as const;
