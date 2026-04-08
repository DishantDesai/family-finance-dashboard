import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import type { GoalStatus } from "@/lib/constants/enums";
import { getGoals, createGoal, updateGoal, deleteGoal } from "../api/goals.api";
import type { CreateGoalDto } from "../types/goal.types";

export function useGoals(status?: GoalStatus | "all") {
  return useQuery({
    queryKey: QUERY_KEYS.goals(status),
    queryFn: () => getGoals(status),
  });
}

export function useGoalMutation() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["goals"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateGoalDto) => createGoal(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateGoalDto> }) =>
      updateGoal(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteGoal(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}
