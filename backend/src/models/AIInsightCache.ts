import { Schema, model, Document } from "mongoose";

export interface IAIInsightCache extends Document {
  month: string;
  prompt: string;
  response: string;
  inputTokens: number;
  outputTokens: number;
  generatedAt: Date;
  createdAt: Date;
}

const AIInsightCacheSchema = new Schema<IAIInsightCache>(
  {
    month: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}$/ },
    prompt: { type: String, default: "" },
    response: { type: String, required: true },
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

AIInsightCacheSchema.index({ month: -1 });

export const AIInsightCache = model<IAIInsightCache>("AIInsightCache", AIInsightCacheSchema);
