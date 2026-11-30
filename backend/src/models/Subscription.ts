import { Schema, model, Document, Types } from "mongoose";
import { OWNERS, Owner } from "../config/constants";
import "./Category"; // Register schema for .populate()
import "./PaymentAccount"; // Register schema for .populate()

export const BILLING_CYCLES = ["weekly", "monthly", "quarterly", "yearly"] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const SUBSCRIPTION_STATUSES = ["active", "trial", "paused", "cancelled"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const SUBSCRIPTION_KINDS = [
  "streaming",
  "software",
  "cloud",
  "phone_internet",
  "delivery",
  "fitness",
  "membership",
  "other",
] as const;
export type SubscriptionKind = (typeof SUBSCRIPTION_KINDS)[number];

export interface ISubscription extends Document {
  name: string;
  // Normalized merchant identity shared with the detector, so a tracked subscription keeps
  // suppressing its own suggestion even after the user renames it.
  merchantKey: string;
  detectionKey: string | null;
  amount: number;
  billingCycle: BillingCycle;
  nextRenewalDate: Date;
  owner: Owner;
  kind: SubscriptionKind;
  status: SubscriptionStatus;
  accountId: Types.ObjectId | null;
  categoryId: Types.ObjectId | null;
  recurringExpenseId: Types.ObjectId | null;
  startDate: Date | null;
  trialEndsAt: Date | null;
  cancelledAt: Date | null;
  notes: string;
  source: "manual" | "detected";
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    name: { type: String, required: true, trim: true },
    merchantKey: { type: String, required: true },
    detectionKey: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    billingCycle: { type: String, enum: BILLING_CYCLES, required: true },
    nextRenewalDate: { type: Date, required: true },
    owner: { type: String, enum: OWNERS, required: true },
    kind: { type: String, enum: SUBSCRIPTION_KINDS, default: "other" },
    status: { type: String, enum: SUBSCRIPTION_STATUSES, default: "active" },
    accountId: { type: Schema.Types.ObjectId, ref: "PaymentAccount", default: null },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    recurringExpenseId: { type: Schema.Types.ObjectId, ref: "Expense", default: null },
    startDate: { type: Date, default: null },
    trialEndsAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    notes: { type: String, default: "" },
    source: { type: String, enum: ["manual", "detected"], default: "manual" },
  },
  { timestamps: true },
);

SubscriptionSchema.index({ status: 1, nextRenewalDate: 1 });
SubscriptionSchema.index({ merchantKey: 1 });

export const Subscription = model<ISubscription>("Subscription", SubscriptionSchema);
