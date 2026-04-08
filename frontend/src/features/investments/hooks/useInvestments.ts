import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import type { AccountType } from "@/lib/constants/enums";
import {
  getInvestments,
  getInvestmentSummary,
  createSnapshot,
  updateSnapshot,
  deleteSnapshot,
} from "../api/investments.api";
import type { CreateSnapshotDto } from "../types/investment.types";

export function useInvestments(
  accountType?: AccountType | "all",
  fromMonth?: string,
  toMonth?: string
) {
  return useQuery({
    queryKey: QUERY_KEYS.investments(accountType, fromMonth, toMonth),
    queryFn: () => getInvestments(accountType, fromMonth, toMonth),
  });
}

export function useInvestmentSummary() {
  return useQuery({
    queryKey: QUERY_KEYS.investmentSummary(),
    queryFn: getInvestmentSummary,
  });
}

export function useInvestmentMutation() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["investments"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateSnapshotDto) => createSnapshot(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateSnapshotDto> }) =>
      updateSnapshot(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSnapshot(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}
