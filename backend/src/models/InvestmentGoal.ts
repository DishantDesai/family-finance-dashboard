import { Schema, model, Document } from "mongoose";
import { ACCOUNT_TYPES, AccountType } from "../config/constants";

export interface IInvestmentGoal extends Document {
  accountType: AccountType;
  targetAmount: number;
  targetDate: string; // YYYY-MM
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const InvestmentGoalSchema = new Schema<IInvestmentGoal>(
  {
    accountType: {
      type: String,
      enum: ACCOUNT_TYPES,
      required: true,
      unique: true,
    },
    targetAmount: { type: Number, required: true, min: 0 },
    targetDate: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export const InvestmentGoal = model<IInvestmentGoal>(
  "InvestmentGoal",
  InvestmentGoalSchema
);
