import type { Owner, IncomeType, AccountType, GoalStatus } from "./enums";

/**
 * Query keys for React Query cache management in the finance dashboard.
 *
 * Each key is a factory function that generates a unique cache key array for different data queries.
 * Cache keys are organized hierarchically by feature domain (dashboard, expenses, income, etc.)
 * to enable selective cache invalidation and organized query management.
 * 
 * @example
 * // Generated keys from factory methods:
 * QUERY_KEYS.dashboard('2024-01') 
 * // => ["dashboard", "summary", "2024-01"]
 * 
 * QUERY_KEYS.expenses('2024-01', 'john', 'food')
 * // => ["expenses", { month: "2024-01", owner: "john", categoryId: "food" }]
 * 
 * QUERY_KEYS.income('2024-01', 'all')
 * // => ["income", { month: "2024-01", owner: "all", type: undefined }]
 * 
 * QUERY_KEYS.investments('savings', '2024-01', '2024-03')
 * // => ["investments", { accountType: "savings", fromMonth: "2024-01", toMonth: "2024-03" }]
 * 
 * QUERY_KEYS.budgetStatus('2024-01')
 * // => ["budgets", "status", "2024-01"]
 * 
 * QUERY_KEYS.accountSummary('acc-123', '2024-01')
 * // => ["accounts", "acc-123", "summary", { month: "2024-01" }]
 * 
 * @example
 * // Usage with useQuery
 * const { data } = useQuery({
 *   queryKey: QUERY_KEYS.expenses('2024-01', 'john', 'food'),
 *   queryFn: () => fetchExpenses(...)
 * })
 * 
 * // Cache invalidation
 * queryClient.invalidateQueries({ 
 *   queryKey: QUERY_KEYS.expenses() 
 * })
 */
export const QUERY_KEYS = {
  dashboard: (month: string) => ["dashboard", "summary", month] as const,
  bestMonth: (month: string) => ["dashboard", "best-month", month] as const,

  expenses: (month?: string, owner?: Owner | "all", categoryId?: string, accountId?: string) =>
    ["expenses", { month, owner, categoryId, accountId }] as const,
  expensesMonthlyTotals: (month: string) =>
    ["expenses", "monthly-totals", month] as const,
  expenseStats: (from?: string, to?: string, owner?: string) =>
    ["expenses", "stats", { from, to, owner }] as const,
  expensesRecurring: () => ["expenses", "recurring"] as const,
  expensesCarryForward: (month: string) => ["expenses", "carry-forward", month] as const,

  income: (month?: string, owner?: Owner | "all", type?: IncomeType | "all") =>
    ["income", { month, owner, type }] as const,
  incomeSources: () => ["income", "sources"] as const,
  incomeStats: (from?: string, to?: string, owner?: Owner | "all", type?: IncomeType | "all") =>
    ["income", "stats", { from, to, owner, type }] as const,

  investments: (
    accountType?: AccountType | "all",
    fromMonth?: string,
    toMonth?: string,
  ) => ["investments", { accountType, fromMonth, toMonth }] as const,
  investmentSummary: () => ["investments", "summary"] as const,
  investmentTotalSummary: (month: string) =>
    ["investments", "total-summary", month] as const,
  // Legacy keys retained until consumers are migrated to the portfolio model.
  gics: () => ["gics"] as const,
  savingsAccounts: () => ["savings-accounts"] as const,
  savingsSnapshots: (accountId: string) =>
    ["savings-accounts", accountId, "snapshots"] as const,
  contributionRooms: (year?: number) =>
    ["contribution-rooms", { year }] as const,
  investmentGoals: () => ["investment-goals"] as const,

  // New consolidated portfolio model.
  portfolioAccounts: (type?: string, owner?: string) =>
    ["portfolio-accounts", { type, owner }] as const,
  portfolioEntries: (accountId: string, params?: object) =>
    ["portfolio-accounts", accountId, "entries", params] as const,
  portfolioSummary: (month: string) =>
    ["portfolio-entries", "summary", month] as const,
  recurringConfigs: (accountId?: string) =>
    ["recurring-configs", { accountId }] as const,

  goals: (status?: GoalStatus | "all") => ["goals", { status }] as const,

  budgets: () => ["budgets", "list"] as const,
  budgetStatus: (month: string) => ["budgets", "status", month] as const,
  monthlyBudget: () => ["budgets", "monthly"] as const,
  budgetTrend: (months: number) => ["budgets", "trend", months] as const,
  budgetOverspend: (months: number) => ["budgets", "overspend", months] as const,

  categories: () => ["categories"] as const,

  accounts: () => ["accounts"] as const,
  accountSummary: (id: string, month?: string) =>
    ["accounts", id, "summary", { month }] as const,
  accountBreakdown: (id: string, params: Record<string, string>) =>
    ["accounts", id, "breakdown", params] as const,

  aiInsightHistory: () => ["ai", "insights", "history"] as const,
  aiInsight: (month: string) => ["ai", "insights", month] as const,

  importBatches: () => ["imports", "list"] as const,
  importBatch: (id: string) => ["imports", id] as const,

  subscriptions: () => ["subscriptions", "list"] as const,
  subscriptionCandidates: () => ["subscriptions", "candidates"] as const,

  chatSettings: () => ["chat", "settings"] as const,
} as const;
