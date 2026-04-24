import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAccounts, createAccount, updateAccount, deleteAccount } from "../api/accounts.api";
import type { CreateAccountDto } from "../types/account.types";

const ACCOUNTS_KEY = ["accounts"] as const;

export function useAccounts() {
  return useQuery({
    queryKey: ACCOUNTS_KEY,
    queryFn: getAccounts,
    staleTime: 10 * 60 * 1000, // accounts change rarely
  });
}

export function useAccountMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY });

  const createMutation = useMutation({
    mutationFn: (dto: CreateAccountDto) => createAccount(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateAccountDto> }) =>
      updateAccount(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAccount(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}
