import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import type { Owner } from "@/lib/constants/enums";
import {
  getExpenses,
  getExpenseStats,
  getRecurringExpenses,
  getCarryForward,
  createExpense,
  updateExpense,
  deleteExpense,
} from "../api/expenses.api";
import type { CreateExpenseDto } from "../types/expense.types";

export function useExpenses(
  month?: string,
  owner?: Owner | "all",
  categoryId?: string | null,
  accountId?: string | null
) {
  return useQuery({
    queryKey: QUERY_KEYS.expenses(month, owner, categoryId ?? undefined, accountId ?? undefined),
    queryFn: () => getExpenses(month, owner, categoryId, accountId),
  });
}

export function useExpenseStats(from?: string, to?: string, owner?: Owner | "all") {
  const ownerParam = owner !== "all" ? owner : undefined;
  return useQuery({
    queryKey: QUERY_KEYS.expenseStats(from, to, ownerParam),
    queryFn: () => getExpenseStats(from, to, ownerParam),
    placeholderData: (prev) => prev,
  });
}

export function useRecurringExpenses() {
  return useQuery({
    queryKey: QUERY_KEYS.expensesRecurring(),
    queryFn: getRecurringExpenses,
    staleTime: 1000 * 60 * 5,
  });
}

export function useCarryForward(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.expensesCarryForward(month),
    queryFn: () => getCarryForward(month),
    enabled: Boolean(month),
    placeholderData: (prev) => prev,
  });
}

export function useExpensesMutation() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["expenses"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["budgets"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateExpenseDto) => createExpense(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateExpenseDto> }) =>
      updateExpense(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}
