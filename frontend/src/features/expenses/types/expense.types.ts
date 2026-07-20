import type { Owner } from "@/lib/constants/enums";
import type { PaymentAccount } from "./account.types";

export interface ExpenseCategory {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  excludeFromTotals?: boolean;
  expenseType?: "need" | "want";
}

export interface Expense {
  _id: string;
  amount: number;
  owner: Owner;
  categoryId: ExpenseCategory;
  subcategory?: string;
  date: string;
  notes?: string;
  month: string;
  isRecurring?: boolean;
  recurringDay?: number;
  accountId?: PaymentAccount | null;
}

export interface CreateExpenseDto {
  amount: number;
  owner: Owner;
  categoryId: string;
  subcategory?: string;
  date: string;
  notes?: string;
  month: string;
  isRecurring?: boolean;
  recurringDay?: number;
  accountId?: string | null;
}

export interface ExpenseFilters {
  owner: Owner | "all";
  categoryId: string | null;
  searchText: string;
}
