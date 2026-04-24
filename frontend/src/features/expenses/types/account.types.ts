export type AccountType = "credit_card" | "debit_card" | "bank_account" | "cash" | "other";

export interface PaymentAccount {
  _id: string;
  name: string;
  type: AccountType;
  emoji: string;
  color: string;
  lastFour?: string;
  isActive: boolean;
}

export interface CreateAccountDto {
  name: string;
  type: AccountType;
  emoji?: string;
  color?: string;
  lastFour?: string;
}

export const ACCOUNT_TYPE_META: Record<AccountType, { label: string; emoji: string; color: string }> = {
  credit_card:  { label: "Credit Card",   emoji: "💳", color: "#6366f1" },
  debit_card:   { label: "Debit Card",    emoji: "🏦", color: "#0ea5e9" },
  bank_account: { label: "Bank Account",  emoji: "🏛️", color: "#10b981" },
  cash:         { label: "Cash",          emoji: "💵", color: "#f59e0b" },
  other:        { label: "Other",         emoji: "💰", color: "#94a3b8" },
};
