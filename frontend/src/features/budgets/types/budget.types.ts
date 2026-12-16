export interface BudgetCategory {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  /** Present on budget status: categories left out of spending totals (e.g. family support). */
  excludeFromTotals?: boolean;
}

/**
 * monthly: each month's spending vs the limit. yearly: the calendar year so far (January → the
 * month being viewed) vs the limit, for spending spread over months, like a trip (FFD-54).
 */
export const BUDGET_PERIODS = ["monthly", "yearly"] as const;
export type BudgetPeriod = (typeof BUDGET_PERIODS)[number];

/** A fixed/permanent category budget — no month field. */
export interface Budget {
  _id: string;
  categoryId: BudgetCategory;
  budgetAmount: number;
  period: BudgetPeriod;
  isActive: boolean;
}

/** A singleton overall spending cap — no month field. */
export interface MonthlyBudget {
  _id: string;
  totalBudget: number;
  notes?: string;
}

/** Budget joined with actual spending for a specific month context. */
export interface BudgetStatus extends Budget {
  month: string;
  /** Compared with the limit: the month for monthly budgets, the year so far for yearly ones. */
  actual: number;
  /** The month on its own (same as `actual` for monthly budgets). */
  monthActual: number;
  utilizationPct: number;
  isOverBudget: boolean;
  isNearBudget: boolean;
}

export interface UpsertBudgetDto {
  categoryId: string;
  budgetAmount: number;
  period?: BudgetPeriod;
}

export interface SetMonthlyBudgetDto {
  totalBudget: number;
  notes?: string;
}

// ─── Trend ──────────────────────────────────────────────────────────────────
export interface TrendMonthPoint {
  month: string;
  actual: number;
}

export interface TrendCategory {
  categoryId: string;
  name: string;
  emoji: string;
  color: string;
  limit: number;
  period: BudgetPeriod;
  /** For yearly budgets, the running total for the year. */
  months: TrendMonthPoint[];
}

export interface TrendResponse {
  months: string[];
  categories: TrendCategory[];
}

// ─── Overspend Heatmap ──────────────────────────────────────────────────────
export interface HeatmapCell {
  month: string;
  actual: number;
  limit: number;
  isOver: boolean;
}

export interface HeatmapCategory {
  categoryId: string;
  name: string;
  emoji: string;
  color: string;
  limit: number;
  period: BudgetPeriod;
  /** For yearly budgets, each cell is the running total for the year. */
  data: HeatmapCell[];
}

export interface OverspendResponse {
  months: string[];
  categories: HeatmapCategory[];
}
