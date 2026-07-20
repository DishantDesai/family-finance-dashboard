import { Schema, model, Document } from "mongoose";
import {
  CATEGORY_TYPES,
  CategoryType,
  EXPENSE_TYPES,
  ExpenseType,
} from "../config/constants";

export interface ISubcategory {
  name: string;
  emoji?: string;
}

export interface ICategory extends Document {
  name: string;
  emoji: string;
  color: string;
  type: CategoryType;
  expenseType: ExpenseType;
  isDefault: boolean;
  excludeFromTotals: boolean;
  subcategories: ISubcategory[];
  createdAt: Date;
  updatedAt: Date;
}

const SubcategorySchema = new Schema<ISubcategory>(
  {
    name: { type: String, required: true, trim: true },
    emoji: { type: String, default: "" },
  },
  { _id: true }
);

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true },
    emoji: { type: String, required: true },
    color: { type: String, required: true },
    type: { type: String, enum: CATEGORY_TYPES, default: "expense" },
    expenseType: { type: String, enum: EXPENSE_TYPES, default: "need" },
    isDefault: { type: Boolean, default: false },
    excludeFromTotals: { type: Boolean, default: false },
    subcategories: { type: [SubcategorySchema], default: [] },
  },
  { timestamps: true }
);

export const Category = model<ICategory>("Category", CategorySchema);
