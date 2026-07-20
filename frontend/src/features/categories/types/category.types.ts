export type CategoryType = "expense" | "income" | "both";

export interface Subcategory {
  _id: string;
  name: string;
  emoji?: string;
}

export type ExpenseType = "need" | "want";

export interface Category {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  type: CategoryType;
  isDefault: boolean;
  excludeFromTotals: boolean;
  expenseType: ExpenseType;
  subcategories: Subcategory[];
}

export interface CreateCategoryDto {
  name: string;
  emoji: string;
  color: string;
  type: CategoryType;
  excludeFromTotals?: boolean;
  expenseType?: ExpenseType;
}

export interface CreateSubcategoryDto {
  name: string;
  emoji?: string;
}
