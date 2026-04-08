import { apiClient } from "@/lib/api/client";
import type { GoalStatus } from "@/lib/constants/enums";
import type { Goal, CreateGoalDto } from "../types/goal.types";

export async function getGoals(status?: GoalStatus | "all"): Promise<Goal[]> {
  const params: Record<string, string> = {};
  if (status && status !== "all") params.status = status;

  const res = await apiClient.get<{ data: Goal[] }>("/goals", { params });
  return res.data.data;
}

export async function createGoal(dto: CreateGoalDto): Promise<Goal> {
  const res = await apiClient.post<{ data: Goal }>("/goals", dto);
  return res.data.data;
}

export async function updateGoal(id: string, dto: Partial<CreateGoalDto>): Promise<Goal> {
  const res = await apiClient.put<{ data: Goal }>(`/goals/${id}`, dto);
  return res.data.data;
}

export async function deleteGoal(id: string): Promise<void> {
  await apiClient.delete(`/goals/${id}`);
}
