import { Schema, model, Document, Types } from "mongoose";
import { OWNERS, Owner, INCOME_TYPES, IncomeType } from "../config/constants";
import "./PaymentAccount"; // Register schema for .populate()

export interface IGoalAllocation {
  goalId: Types.ObjectId;
  amount: number;
}

export interface IIncome extends Document {
  amount: number;
  owner: Owner;
  type: IncomeType;
  source: string;
  date: Date;
  notes: string;
  month: string;
  goalAllocation: IGoalAllocation[];
  accountId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const IncomeSchema = new Schema<IIncome>(
  {
    amount: { type: Number, required: true, min: 0 },
    owner: { type: String, enum: OWNERS, required: true },
    type: { type: String, enum: INCOME_TYPES, required: true },
    source: { type: String, default: "" },
    date: { type: Date, required: true },
    notes: { type: String, default: "" },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    goalAllocation: [
      {
        goalId: { type: Schema.Types.ObjectId, ref: "Goal" },
        amount: { type: Number, min: 0 },
      },
    ],
    accountId: { type: Schema.Types.ObjectId, ref: "PaymentAccount", default: null },
  },
  { timestamps: true }
);

IncomeSchema.index({ month: 1 });
IncomeSchema.index({ owner: 1, month: 1 });
IncomeSchema.index({ type: 1 });

export const Income = model<IIncome>("Income", IncomeSchema);
