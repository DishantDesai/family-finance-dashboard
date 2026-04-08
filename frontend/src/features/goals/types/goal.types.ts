import type { GoalCategory, GoalStatus, GoalPriority } from "@/lib/constants/enums";

export interface Goal {
  _id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string;
  priority: GoalPriority;
  category: GoalCategory;
  status: GoalStatus;
  emoji: string;
  color: string;
  notes?: string;
}

export interface CreateGoalDto {
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string;
  priority: GoalPriority;
  category: GoalCategory;
  status: GoalStatus;
  emoji: string;
  color: string;
  notes?: string;
}
