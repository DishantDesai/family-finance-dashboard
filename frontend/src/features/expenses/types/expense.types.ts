import type { Owner } from "@/lib/constants/enums";

export interface ExpenseCategory {
  _id: string;
  name: string;
  emoji: string;
  color: string;
}

export interface Expense {
  _id: string;
  amount: number;
  owner: Owner;
  categoryId: ExpenseCategory;
  date: string;
  notes?: string;
  month: string;
}

export interface CreateExpenseDto {
  amount: number;
  owner: Owner;
  categoryId: string;
  date: string;
  notes?: string;
  month: string;
}

export interface ExpenseFilters {
  owner: Owner | "all";
  categoryId: string | null;
  searchText: string;
}
