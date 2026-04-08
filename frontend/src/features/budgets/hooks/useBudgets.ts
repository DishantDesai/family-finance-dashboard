import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import {
  getBudgets,
  upsertBudget,
  deleteBudget,
  getBudgetStatus,
  getMonthlyBudget,
  setMonthlyBudget,
} from "../api/budgets.api";
import type { UpsertBudgetDto, SetMonthlyBudgetDto } from "../types/budget.types";

export function useBudgets(month?: string) {
  return useQuery({
    queryKey: QUERY_KEYS.budgets(month),
    queryFn: () => getBudgets(month),
    enabled: Boolean(month),
  });
}

export function useBudgetStatus(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.budgetStatus(month),
    queryFn: () => getBudgetStatus(month),
    enabled: Boolean(month),
  });
}

export function useMonthlyBudget(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.monthlyBudget(month),
    queryFn: () => getMonthlyBudget(month),
    enabled: Boolean(month),
  });
}

export function useBudgetMutation() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["budgets"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const upsertMutation = useMutation({
    mutationFn: (dto: UpsertBudgetDto) => upsertBudget(dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBudget(id),
    onSuccess: invalidate,
  });

  return { upsertMutation, deleteMutation };
}

export function useMonthlyBudgetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: SetMonthlyBudgetDto) => setMonthlyBudget(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
