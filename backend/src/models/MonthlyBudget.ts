import { Schema, model, Document } from "mongoose";

/**
 * MonthlyBudget is now a singleton document representing the household's
 * permanent overall spending cap. It is no longer keyed by month.
 *
 * To enforce singleton-ness at the schema level we use a fixed `singleton`
 * key with a unique index — only one document with key "primary" can exist.
 */
export interface IMonthlyBudget extends Document {
  singleton: string;
  totalBudget: number;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const MonthlyBudgetSchema = new Schema<IMonthlyBudget>(
  {
    singleton: {
      type: String,
      required: true,
      default: "primary",
      unique: true,
    },
    totalBudget: { type: Number, required: true, min: 0 },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export const MonthlyBudget = model<IMonthlyBudget>(
  "MonthlyBudget",
  MonthlyBudgetSchema
);
