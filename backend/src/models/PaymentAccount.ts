import { Schema, model, Document } from "mongoose";

export type AccountType = "credit_card" | "debit_card" | "bank_account" | "cash" | "other";

export interface IPaymentAccount extends Document {
  name: string;
  type: AccountType;
  emoji: string;
  color: string;
  lastFour?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentAccountSchema = new Schema<IPaymentAccount>(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["credit_card", "debit_card", "bank_account", "cash", "other"],
      required: true,
    },
    emoji: { type: String, default: "💳" },
    color: { type: String, default: "#6366f1" },
    lastFour: { type: String, maxlength: 4 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

PaymentAccountSchema.index({ type: 1 });

export const PaymentAccount = model<IPaymentAccount>("PaymentAccount", PaymentAccountSchema);
