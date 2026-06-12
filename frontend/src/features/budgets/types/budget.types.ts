export interface BudgetCategory {
  _id: string;
  name: string;
  emoji: string;
  color: string;
}

/** A fixed/permanent category budget — no month field. */
export interface Budget {
  _id: string;
  categoryId: BudgetCategory;
  budgetAmount: number;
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
  actual: number;
  utilizationPct: number;
  isOverBudget: boolean;
  isNearBudget: boolean;
}

export interface UpsertBudgetDto {
  categoryId: string;
  budgetAmount: number;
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
  data: HeatmapCell[];
}

export interface OverspendResponse {
  months: string[];
  categories: HeatmapCategory[];
}
