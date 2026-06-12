import { Schema, model, Document, Types } from "mongoose";

export interface IBudget extends Document {
  categoryId: Types.ObjectId;
  budgetAmount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BudgetSchema = new Schema<IBudget>(
  {
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      unique: true,
    },
    budgetAmount: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// One fixed/permanent budget per category. Month is no longer part of the schema —
// month context is applied only when looking up actual spending against the limit.
BudgetSchema.index({ categoryId: 1 }, { unique: true });

export const Budget = model<IBudget>("Budget", BudgetSchema);
