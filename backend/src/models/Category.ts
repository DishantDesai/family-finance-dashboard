import { Schema, model, Document } from "mongoose";
import { CATEGORY_TYPES, CategoryType } from "../config/constants";

export interface ICategory extends Document {
  name: string;
  emoji: string;
  color: string;
  type: CategoryType;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true },
    emoji: { type: String, required: true },
    color: { type: String, required: true },
    type: { type: String, enum: CATEGORY_TYPES, default: "expense" },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Category = model<ICategory>("Category", CategorySchema);
