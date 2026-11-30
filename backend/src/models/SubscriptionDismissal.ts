import { Schema, model, Document } from "mongoose";

export interface ISubscriptionDismissal extends Document {
  detectionKey: string;
  createdAt: Date;
}

const SubscriptionDismissalSchema = new Schema<ISubscriptionDismissal>(
  {
    detectionKey: { type: String, required: true, unique: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const SubscriptionDismissal = model<ISubscriptionDismissal>(
  "SubscriptionDismissal",
  SubscriptionDismissalSchema,
);
