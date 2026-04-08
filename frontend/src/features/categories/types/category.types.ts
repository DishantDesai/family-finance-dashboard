export type CategoryType = "expense" | "income" | "both";

export interface Category {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  type: CategoryType;
  isDefault: boolean;
}

export interface CreateCategoryDto {
  name: string;
  emoji: string;
  color: string;
  type: CategoryType;
}
