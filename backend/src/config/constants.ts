export const OWNERS = ["Dishant", "Jhanvi", "Family"] as const;
export type Owner = (typeof OWNERS)[number];

/** Owners that are real people (can link a chat account). "Family" is shared, not a person. */
export const PERSON_OWNERS = ["Dishant", "Jhanvi"] as const satisfies readonly Owner[];
export type PersonOwner = (typeof PERSON_OWNERS)[number];

/** Chat apps the bot can run on. Adding one means writing an adapter in src/channels/. */
export const CHAT_CHANNELS = ["telegram", "whatsapp"] as const;
export type ChatChannel = (typeof CHAT_CHANNELS)[number];

/**
 * Single-household today. Chat settings and person links are already keyed by
 * household so multi-tenancy (FFD-38) can be added without a data migration.
 */
export const DEFAULT_HOUSEHOLD_ID = "home";

/**
 * How a category budget is measured (FFD-54). monthly: each month's spending vs the limit.
 * yearly: the calendar year's spending so far (Jan → the month being viewed) vs the limit, for
 * spending that is spread over months, like a trip.
 */
export const BUDGET_PERIODS = ["monthly", "yearly"] as const;
export type BudgetPeriod = (typeof BUDGET_PERIODS)[number];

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

export const EXPENSE_TYPES = ["need", "want"] as const;
export type ExpenseType = (typeof EXPENSE_TYPES)[number];

export const DEFAULT_CATEGORIES = [
  { name: "Groceries", emoji: "🛒", color: "#059669", type: "expense", expenseType: "need" },
  { name: "Rent", emoji: "🏠", color: "#4f46e5", type: "expense", expenseType: "need" },
  { name: "Utilities", emoji: "⚡", color: "#d97706", type: "expense", expenseType: "need" },
  { name: "Transport", emoji: "🚗", color: "#0891b2", type: "expense", expenseType: "need" },
  { name: "Dining", emoji: "🍽️", color: "#db2777", type: "expense", expenseType: "want" },
  { name: "Entertainment", emoji: "🎬", color: "#7c3aed", type: "expense", expenseType: "want" },
  { name: "Healthcare", emoji: "💊", color: "#dc2626", type: "expense", expenseType: "need" },
  { name: "Shopping", emoji: "🛍️", color: "#ea580c", type: "expense", expenseType: "want" },
  { name: "Family Support", emoji: "❤️", color: "#e11d48", type: "expense", expenseType: "need" },
  { name: "Salary", emoji: "💼", color: "#16a34a", type: "income", expenseType: "need" },
  { name: "Bonus", emoji: "🎁", color: "#ca8a04", type: "income", expenseType: "need" },
  { name: "Dividend", emoji: "📈", color: "#0d9488", type: "income", expenseType: "need" },
  { name: "Other", emoji: "📦", color: "#64748b", type: "both", expenseType: "want" },
] as const;
