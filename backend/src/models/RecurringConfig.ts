import { Schema, model, Document, Types } from "mongoose";

export type RecurringFrequency = "weekly" | "biweekly" | "monthly";
export type RecurringEntryType =
  | "contribution"
  | "employer_match"
  | "bonus_contribution"
  | "withdrawal";

export interface IRecurringConfig extends Document {
  accountId: Types.ObjectId;
  entryType: RecurringEntryType;
  amount: number;
  frequency: RecurringFrequency;
  dayOfMonth?: number; // 1-31, for monthly
  dayOfWeek?: number; // 0=Sun…6=Sat, for weekly/biweekly
  startDate: Date;
  endDate?: Date;
  nextRunDate: Date;
  lastRunDate?: Date;
  isActive: boolean;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const RecurringConfigSchema = new Schema<IRecurringConfig>(
  {
    accountId: {
      type: Schema.Types.ObjectId,
      ref: "PortfolioAccount",
      required: true,
    },
    entryType: {
      type: String,
      enum: [
        "contribution",
        "employer_match",
        "bonus_contribution",
        "withdrawal",
      ],
      required: true,
    },
    amount: { type: Number, required: true, min: 0 },
    frequency: {
      type: String,
      enum: ["weekly", "biweekly", "monthly"],
      required: true,
    },
    dayOfMonth: { type: Number, min: 1, max: 31 },
    dayOfWeek: { type: Number, min: 0, max: 6 }, // 5 = Friday
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    nextRunDate: { type: Date, required: true },
    lastRunDate: { type: Date },
    isActive: { type: Boolean, default: true },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

RecurringConfigSchema.index({ nextRunDate: 1, isActive: 1 });
RecurringConfigSchema.index({ accountId: 1 });

export const RecurringConfig = model<IRecurringConfig>(
  "RecurringConfig",
  RecurringConfigSchema
);
