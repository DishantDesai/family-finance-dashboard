import { Schema, model, Document } from "mongoose";
import {
  GOAL_CATEGORIES,
  GoalCategory,
  GOAL_STATUSES,
  GoalStatus,
  GOAL_PRIORITIES,
  GoalPriority,
} from "../config/constants";

export interface IGoal extends Document {
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: Date;
  priority: GoalPriority;
  category: GoalCategory;
  status: GoalStatus;
  emoji: string;
  color: string;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const GoalSchema = new Schema<IGoal>(
  {
    name: { type: String, required: true, trim: true },
    targetAmount: { type: Number, required: true, min: 0 },
    savedAmount: { type: Number, required: true, default: 0, min: 0 },
    targetDate: { type: Date },
    priority: { type: String, enum: GOAL_PRIORITIES, default: "medium" },
    category: { type: String, enum: GOAL_CATEGORIES, default: "other" },
    status: { type: String, enum: GOAL_STATUSES, default: "active" },
    emoji: { type: String, default: "🎯" },
    color: { type: String, default: "#4f46e5" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Goal = model<IGoal>("Goal", GoalSchema);
