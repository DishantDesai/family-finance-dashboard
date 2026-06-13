import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import type { Owner, IncomeType } from "@/lib/constants/enums";
import { getIncome, createIncome, updateIncome, deleteIncome, getIncomeSources, getIncomeStats } from "../api/income.api";
import type { CreateIncomeDto } from "../types/income.types";

export function useIncome(month?: string, owner?: Owner | "all", type?: IncomeType | "all") {
  return useQuery({
    queryKey: QUERY_KEYS.income(month, owner, type),
    queryFn: () => getIncome(month, owner, type),
  });
}

export function useIncomeSources() {
  return useQuery({
    queryKey: QUERY_KEYS.incomeSources(),
    queryFn: getIncomeSources,
    staleTime: 1000 * 60 * 5,
  });
}

export function useIncomeStats(from?: string, to?: string, owner?: Owner | "all", type?: IncomeType | "all") {
  return useQuery({
    queryKey: QUERY_KEYS.incomeStats(from, to, owner, type),
    queryFn: () => getIncomeStats(from, to, owner, type),
    placeholderData: (prev) => prev,
  });
}

export function useIncomeMutation() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["income"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["expenses", "carry-forward"] });
  };

  const invalidateSources = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.incomeSources() });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateIncomeDto) => createIncome(dto),
    onSuccess: () => { invalidate(); invalidateSources(); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateIncomeDto> }) =>
      updateIncome(id, dto),
    onSuccess: () => { invalidate(); invalidateSources(); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteIncome(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}
