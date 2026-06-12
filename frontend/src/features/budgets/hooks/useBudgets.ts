import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import {
  getBudgets,
  upsertBudget,
  updateBudget,
  deleteBudget,
  getBudgetStatus,
  getMonthlyBudget,
  setMonthlyBudget,
  getBudgetTrend,
  getBudgetOverspend,
} from "../api/budgets.api";
import type {
  UpsertBudgetDto,
  SetMonthlyBudgetDto,
} from "../types/budget.types";

export function useBudgets() {
  return useQuery({
    queryKey: QUERY_KEYS.budgets(),
    queryFn: () => getBudgets(),
  });
}

export function useBudgetStatus(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.budgetStatus(month),
    queryFn: () => getBudgetStatus(month),
    enabled: Boolean(month),
  });
}

export function useMonthlyBudget() {
  return useQuery({
    queryKey: QUERY_KEYS.monthlyBudget(),
    queryFn: () => getMonthlyBudget(),
  });
}

export function useBudgetTrend(months = 6) {
  return useQuery({
    queryKey: QUERY_KEYS.budgetTrend(months),
    queryFn: () => getBudgetTrend(months),
  });
}

export function useBudgetOverspend(months = 12) {
  return useQuery({
    queryKey: QUERY_KEYS.budgetOverspend(months),
    queryFn: () => getBudgetOverspend(months),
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

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<UpsertBudgetDto> }) =>
      updateBudget(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBudget(id),
    onSuccess: invalidate,
  });

  return { upsertMutation, updateMutation, deleteMutation };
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
