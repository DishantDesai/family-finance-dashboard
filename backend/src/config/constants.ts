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

export const GOAL_CATEGORIES = [
  "house",
  "car",
  "vacation",
  "emergency",
  "other",
] as const;
export type GoalCategory = (typeof GOAL_CATEGORIES)[number];

export const GOAL_STATUSES = ["active", "completed", "paused"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const GOAL_PRIORITIES = ["high", "medium", "low"] as const;
export type GoalPriority = (typeof GOAL_PRIORITIES)[number];

export const CATEGORY_TYPES = ["expense", "income", "both"] as const;
export type CategoryType = (typeof CATEGORY_TYPES)[number];

export const DEFAULT_CATEGORIES = [
  { name: "Groceries", emoji: "🛒", color: "#059669", type: "expense" },
  { name: "Rent", emoji: "🏠", color: "#4f46e5", type: "expense" },
  { name: "Utilities", emoji: "⚡", color: "#d97706", type: "expense" },
  { name: "Transport", emoji: "🚗", color: "#0891b2", type: "expense" },
  { name: "Dining", emoji: "🍽️", color: "#db2777", type: "expense" },
  { name: "Entertainment", emoji: "🎬", color: "#7c3aed", type: "expense" },
  { name: "Healthcare", emoji: "💊", color: "#dc2626", type: "expense" },
  { name: "Shopping", emoji: "🛍️", color: "#ea580c", type: "expense" },
  { name: "Family Support", emoji: "❤️", color: "#e11d48", type: "expense" },
  { name: "Salary", emoji: "💼", color: "#16a34a", type: "income" },
  { name: "Bonus", emoji: "🎁", color: "#ca8a04", type: "income" },
  { name: "Dividend", emoji: "📈", color: "#0d9488", type: "income" },
  { name: "Other", emoji: "📦", color: "#64748b", type: "both" },
] as const;
