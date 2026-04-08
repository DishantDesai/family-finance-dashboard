export interface BudgetCategory {
  _id: string;
  name: string;
  emoji: string;
  color: string;
}

export interface Budget {
  _id: string;
  categoryId: BudgetCategory;
  month: string;
  budgetAmount: number;
}

export interface MonthlyBudget {
  _id: string;
  month: string;
  totalBudget: number;
  notes?: string;
}

export interface BudgetStatus extends Budget {
  actual: number;
  utilizationPct: number;
  isOverBudget: boolean;
  isNearBudget: boolean;
}

export interface UpsertBudgetDto {
  categoryId: string;
  month: string;
  budgetAmount: number;
}

export interface SetMonthlyBudgetDto {
  month: string;
  totalBudget: number;
  notes?: string;
}
