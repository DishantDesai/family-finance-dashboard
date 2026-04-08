import { Schema, model, Document, Types } from "mongoose";
import { OWNERS, Owner } from "../config/constants";

export interface IExpense extends Document {
  amount: number;
  owner: Owner;
  categoryId: Types.ObjectId;
  date: Date;
  notes: string;
  month: string;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    amount: { type: Number, required: true, min: 0 },
    owner: { type: String, enum: OWNERS, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    date: { type: Date, required: true },
    notes: { type: String, default: "" },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  },
  { timestamps: true }
);

ExpenseSchema.index({ month: 1 });
ExpenseSchema.index({ owner: 1, month: 1 });
ExpenseSchema.index({ categoryId: 1, month: 1 });

export const Expense = model<IExpense>("Expense", ExpenseSchema);
