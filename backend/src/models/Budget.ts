import { Schema, model, Document, Types } from "mongoose";

export interface IBudget extends Document {
  categoryId: Types.ObjectId;
  month: string;
  budgetAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

const BudgetSchema = new Schema<IBudget>(
  {
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    budgetAmount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

BudgetSchema.index({ categoryId: 1, month: 1 }, { unique: true });

export const Budget = model<IBudget>("Budget", BudgetSchema);
