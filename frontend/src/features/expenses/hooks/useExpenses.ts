import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import type { Owner } from "@/lib/constants/enums";
import {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
} from "../api/expenses.api";
import type { CreateExpenseDto } from "../types/expense.types";

export function useExpenses(month?: string, owner?: Owner | "all", categoryId?: string | null) {
  return useQuery({
    queryKey: QUERY_KEYS.expenses(month, owner, categoryId ?? undefined),
    queryFn: () => getExpenses(month, owner, categoryId),
    enabled: Boolean(month),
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
