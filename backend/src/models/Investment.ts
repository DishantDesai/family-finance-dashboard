import { Schema, model, Document } from "mongoose";
import { ACCOUNT_TYPES, AccountType } from "../config/constants";

export const CONTRIBUTION_TYPES = ["regular", "bonus"] as const;
export type ContributionType = (typeof CONTRIBUTION_TYPES)[number];

export interface IInvestment extends Document {
  accountType: AccountType;
  month: string;
  balance: number;
  contribution: number;
  withdrawals: number;
  employer_match: number;
  contribution_type: ContributionType;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const InvestmentSchema = new Schema<IInvestment>(
  {
    accountType: { type: String, enum: ACCOUNT_TYPES, required: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    balance: { type: Number, required: true, min: 0 },
    contribution: { type: Number, default: 0, min: 0 },
    withdrawals: { type: Number, default: 0, min: 0 },
    employer_match: { type: Number, default: 0, min: 0 },
    contribution_type: {
      type: String,
      enum: CONTRIBUTION_TYPES,
      default: "regular",
    },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

InvestmentSchema.index({ accountType: 1, month: 1 }, { unique: true });
InvestmentSchema.index({ month: 1 });

export const Investment = model<IInvestment>("Investment", InvestmentSchema);
