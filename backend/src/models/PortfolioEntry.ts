import { Schema, model, Document, Types } from "mongoose";

export type EntryType =
  | "balance_snapshot"
  | "contribution"
  | "employer_match"
  | "bonus_contribution"
  | "withdrawal";

export interface IPortfolioEntry extends Document {
  accountId: Types.ObjectId;
  month: string; // YYYY-MM
  date: Date;
  type: EntryType;
  amount: number;
  recurringConfigId?: Types.ObjectId; // set if auto-posted by cron
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const PortfolioEntrySchema = new Schema<IPortfolioEntry>(
  {
    accountId: {
      type: Schema.Types.ObjectId,
      ref: "PortfolioAccount",
      required: true,
    },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    date: { type: Date, required: true },
    type: {
      type: String,
      enum: [
        "balance_snapshot",
        "contribution",
        "employer_match",
        "bonus_contribution",
        "withdrawal",
      ],
      required: true,
    },
    amount: { type: Number, required: true, min: 0 },
    recurringConfigId: {
      type: Schema.Types.ObjectId,
      ref: "RecurringConfig",
    },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

// Allow multiple entries per account per month (e.g. balance + contribution in same month)
PortfolioEntrySchema.index({ accountId: 1, month: 1, type: 1 });
PortfolioEntrySchema.index({ month: 1 });
PortfolioEntrySchema.index({ recurringConfigId: 1 });

export const PortfolioEntry = model<IPortfolioEntry>(
  "PortfolioEntry",
  PortfolioEntrySchema
);
