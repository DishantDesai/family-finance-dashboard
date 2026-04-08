import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import type { Owner, IncomeType } from "@/lib/constants/enums";
import { getIncome, createIncome, updateIncome, deleteIncome } from "../api/income.api";
import type { CreateIncomeDto } from "../types/income.types";

export function useIncome(month?: string, owner?: Owner | "all", type?: IncomeType | "all") {
  return useQuery({
    queryKey: QUERY_KEYS.income(month, owner, type),
    queryFn: () => getIncome(month, owner, type),
    enabled: Boolean(month),
  });
}

export function useIncomeMutation() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["income"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateIncomeDto) => createIncome(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateIncomeDto> }) =>
      updateIncome(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteIncome(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}
