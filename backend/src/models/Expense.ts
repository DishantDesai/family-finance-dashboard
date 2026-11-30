import { Schema, model, Document, Types } from "mongoose";
import { OWNERS, Owner } from "../config/constants";
import "./PaymentAccount"; // Register schema for .populate()

export interface IExpense extends Document {
  amount: number;
  owner: Owner;
  categoryId: Types.ObjectId;
  subcategory: string;
  date: Date;
  notes: string;
  // Raw merchant text from an imported statement; empty for manually entered expenses.
  description: string;
  month: string;
  isRecurring: boolean;
  recurringDay: number;
  accountId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    amount: { type: Number, required: true, min: 0 },
    owner: { type: String, enum: OWNERS, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    subcategory: { type: String, default: "" },
    date: { type: Date, required: true },
    notes: { type: String, default: "" },
    description: { type: String, default: "" },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    isRecurring: { type: Boolean, default: false },
    recurringDay: { type: Number, min: 1, max: 28, default: 1 },
    accountId: { type: Schema.Types.ObjectId, ref: "PaymentAccount", default: null },
  },
  { timestamps: true }
);

ExpenseSchema.index({ month: 1 });
ExpenseSchema.index({ owner: 1, month: 1 });
ExpenseSchema.index({ categoryId: 1, month: 1 });

export const Expense = model<IExpense>("Expense", ExpenseSchema);
