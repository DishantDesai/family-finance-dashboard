export type CategoryType = "expense" | "income" | "both";

export interface Subcategory {
  _id: string;
  name: string;
  emoji?: string;
}

export interface Category {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  type: CategoryType;
  isDefault: boolean;
  excludeFromTotals: boolean;
  subcategories: Subcategory[];
}

export interface CreateCategoryDto {
  name: string;
  emoji: string;
  color: string;
  type: CategoryType;
  excludeFromTotals?: boolean;
}

export interface CreateSubcategoryDto {
  name: string;
  emoji?: string;
}
