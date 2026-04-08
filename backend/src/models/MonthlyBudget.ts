import { Schema, model, Document } from "mongoose";

export interface IMonthlyBudget extends Document {
  month: string;
  totalBudget: number;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const MonthlyBudgetSchema = new Schema<IMonthlyBudget>(
  {
    month: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}$/ },
    totalBudget: { type: Number, required: true, min: 0 },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export const MonthlyBudget = model<IMonthlyBudget>("MonthlyBudget", MonthlyBudgetSchema);
