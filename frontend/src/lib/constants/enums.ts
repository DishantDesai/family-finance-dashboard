export const OWNERS = ["Dishant", "Jhanvi", "Family"] as const;
export type Owner = (typeof OWNERS)[number];

export const INCOME_TYPES = ["salary", "bonus", "dividend", "other"] as const;
export type IncomeType = (typeof INCOME_TYPES)[number];

export const ACCOUNT_TYPES = [
  "TFSA_Dishant",
  "TFSA_Jhanvi",
  "FHSA_Dishant",
  "FHSA_Jhanvi",
  "RRSP",
  "Savings_30Day",
  "GIC_6mo",
  "GIC_9mo",
  "GIC_1yr",
  "Emergency_RBC",
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const GOAL_CATEGORIES = ["house", "car", "vacation", "emergency", "other"] as const;
export type GoalCategory = (typeof GOAL_CATEGORIES)[number];

export const GOAL_STATUSES = ["active", "completed", "paused"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const GOAL_PRIORITIES = ["high", "medium", "low"] as const;
export type GoalPriority = (typeof GOAL_PRIORITIES)[number];

export const CHART_PERIODS = ["3m", "6m", "12m", "all"] as const;
export type ChartPeriod = (typeof CHART_PERIODS)[number];

export const MODAL_TYPES = [
  "addExpense",
  "editExpense",
  "addIncome",
  "editIncome",
  "addGoal",
  "editGoal",
  "addSnapshot",
  "editSnapshot",
  "addCategory",
  "editCategory",
  "setBudget",
  "setMonthlyBudget",
] as const;
export type ModalType = (typeof MODAL_TYPES)[number];

export const ACCOUNT_LABELS: Record<AccountType, string> = {
  TFSA_Dishant: "TFSA (Dishant)",
  TFSA_Jhanvi: "TFSA (Jhanvi)",
  FHSA_Dishant: "FHSA (Dishant)",
  FHSA_Jhanvi: "FHSA (Jhanvi)",
  RRSP: "RRSP",
  Savings_30Day: "30-Day Notice Savings",
  GIC_6mo: "6-Month GIC",
  GIC_9mo: "9-Month GIC",
  GIC_1yr: "1-Year GIC",
  Emergency_RBC: "Emergency Fund (RBC)",
};
