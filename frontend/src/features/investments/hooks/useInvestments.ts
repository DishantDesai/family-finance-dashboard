import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import type { AccountType } from "@/lib/constants/enums";
import {
  getInvestments,
  getInvestmentSummary,
  createSnapshot,
  updateSnapshot,
  deleteSnapshot,
  getGICs,
  createGIC,
  updateGIC,
  deleteGIC,
  getSavingsAccounts,
  createSavingsAccount,
  updateSavingsAccount,
  deleteSavingsAccount,
  upsertSavingsSnapshot,
  getSavingsSnapshots,
  getContributionRooms,
  upsertContributionRoom,
  deleteContributionRoom,
  getInvestmentGoals,
  upsertInvestmentGoal,
  deleteInvestmentGoal,
  getTotalSavingsSummary,
  getPortfolioAccounts,
  createPortfolioAccount,
  updatePortfolioAccount,
  deletePortfolioAccount,
  getEntriesByAccount,
  createPortfolioEntry,
  updatePortfolioEntry,
  deletePortfolioEntry,
  getPortfolioSummary,
  getRecurringConfigs,
  createRecurringConfig,
  updateRecurringConfig,
  deleteRecurringConfig,
  toggleRecurringConfig,
} from "../api/investments.api";
import type {
  CreateSnapshotDto,
  CreateGICDto,
  CreateSavingsAccountDto,
  UpsertContributionRoomDto,
  UpsertInvestmentGoalDto,
  PortfolioAccountType,
  PortfolioOwner,
  CreatePortfolioAccountDto,
  CreatePortfolioEntryDto,
  CreateRecurringConfigDto,
} from "../types/investment.types";

const STALE_TIME = 1000 * 60 * 2;

export function useInvestments(
  accountType?: AccountType | "all",
  fromMonth?: string,
  toMonth?: string
) {
  return useQuery({
    queryKey: QUERY_KEYS.investments(accountType, fromMonth, toMonth),
    queryFn: () => getInvestments(accountType, fromMonth, toMonth),
    staleTime: STALE_TIME,
    placeholderData: (prev) => prev,
  });
}

export function useInvestmentSummary() {
  return useQuery({
    queryKey: QUERY_KEYS.investmentSummary(),
    queryFn: getInvestmentSummary,
    staleTime: STALE_TIME,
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

// ---------------------------------------------------------------------------
// Total Savings Summary
// ---------------------------------------------------------------------------
export function useTotalSavingsSummary(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.investmentTotalSummary(month),
    queryFn: () => getTotalSavingsSummary(month),
    staleTime: STALE_TIME,
    placeholderData: (prev) => prev,
  });
}

// ---------------------------------------------------------------------------
// GICs
// ---------------------------------------------------------------------------
export function useGICs() {
  return useQuery({
    queryKey: QUERY_KEYS.gics(),
    queryFn: getGICs,
    staleTime: STALE_TIME,
  });
}

export function useGICMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["gics"] });
    queryClient.invalidateQueries({ queryKey: ["investments", "total-summary"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateGICDto) => createGIC(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateGICDto> }) =>
      updateGIC(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteGIC(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}

// ---------------------------------------------------------------------------
// Savings Accounts
// ---------------------------------------------------------------------------
export function useSavingsAccounts() {
  return useQuery({
    queryKey: QUERY_KEYS.savingsAccounts(),
    queryFn: getSavingsAccounts,
    staleTime: STALE_TIME,
  });
}

export function useSavingsSnapshots(accountId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.savingsSnapshots(accountId),
    queryFn: () => getSavingsSnapshots(accountId),
    staleTime: STALE_TIME,
    enabled: Boolean(accountId),
    placeholderData: (prev) => prev,
  });
}

export function useSavingsAccountMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["savings-accounts"] });
    queryClient.invalidateQueries({ queryKey: ["investments", "total-summary"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateSavingsAccountDto) => createSavingsAccount(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<CreateSavingsAccountDto> }) =>
      updateSavingsAccount(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSavingsAccount(id),
    onSuccess: invalidate,
  });

  const snapshotMutation = useMutation({
    mutationFn: ({
      accountId,
      month,
      balance,
    }: {
      accountId: string;
      month: string;
      balance: number;
    }) => upsertSavingsSnapshot(accountId, month, balance),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation, snapshotMutation };
}

// ---------------------------------------------------------------------------
// Contribution Rooms
// ---------------------------------------------------------------------------
export function useContributionRooms(year?: number) {
  return useQuery({
    queryKey: QUERY_KEYS.contributionRooms(year),
    queryFn: () => getContributionRooms(year),
    staleTime: STALE_TIME,
    placeholderData: (prev) => prev,
  });
}

export function useContributionRoomMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["contribution-rooms"] });
  };

  const upsertMutation = useMutation({
    mutationFn: (dto: UpsertContributionRoomDto) => upsertContributionRoom(dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteContributionRoom(id),
    onSuccess: invalidate,
  });

  return { upsertMutation, deleteMutation };
}

// ---------------------------------------------------------------------------
// Investment Goals
// ---------------------------------------------------------------------------
export function useInvestmentGoals() {
  return useQuery({
    queryKey: QUERY_KEYS.investmentGoals(),
    queryFn: getInvestmentGoals,
    staleTime: STALE_TIME,
  });
}

export function useInvestmentGoalMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["investment-goals"] });
  };

  const upsertMutation = useMutation({
    mutationFn: (dto: UpsertInvestmentGoalDto) => upsertInvestmentGoal(dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteInvestmentGoal(id),
    onSuccess: invalidate,
  });

  return { upsertMutation, deleteMutation };
}

// ---------------------------------------------------------------------------
// Portfolio Accounts (consolidated model)
// ---------------------------------------------------------------------------
export function usePortfolioAccounts(params?: {
  type?: PortfolioAccountType;
  owner?: PortfolioOwner;
}) {
  return useQuery({
    queryKey: QUERY_KEYS.portfolioAccounts(params?.type, params?.owner),
    queryFn: () => getPortfolioAccounts(params),
    staleTime: STALE_TIME,
    placeholderData: (prev) => prev,
  });
}

export function usePortfolioSummary(month: string) {
  return useQuery({
    queryKey: QUERY_KEYS.portfolioSummary(month),
    queryFn: () => getPortfolioSummary(month),
    staleTime: STALE_TIME,
    placeholderData: (prev) => prev,
    enabled: Boolean(month),
  });
}

export function useEntriesByAccount(
  accountId: string,
  params?: { month?: string; from?: string; to?: string }
) {
  return useQuery({
    queryKey: QUERY_KEYS.portfolioEntries(accountId, params),
    queryFn: () => getEntriesByAccount(accountId, params),
    staleTime: STALE_TIME,
    placeholderData: (prev) => prev,
    enabled: Boolean(accountId),
  });
}

export function useRecurringConfigs(params?: {
  accountId?: string;
  isActive?: boolean;
}) {
  return useQuery({
    queryKey: QUERY_KEYS.recurringConfigs(params?.accountId),
    queryFn: () => getRecurringConfigs(params),
    staleTime: STALE_TIME,
  });
}

export function usePortfolioAccountMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["portfolio-accounts"] });
    queryClient.invalidateQueries({ queryKey: ["portfolio-entries", "summary"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreatePortfolioAccountDto) => createPortfolioAccount(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: string;
      dto: Partial<CreatePortfolioAccountDto>;
    }) => updatePortfolioAccount(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deletePortfolioAccount(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation };
}

export function usePortfolioEntryMutations() {
  const queryClient = useQueryClient();

  const invalidate = (accountId?: string) => {
    if (accountId) {
      queryClient.invalidateQueries({
        queryKey: ["portfolio-accounts", accountId, "entries"],
      });
    }
    queryClient.invalidateQueries({ queryKey: ["portfolio-entries", "summary"] });
    queryClient.invalidateQueries({ queryKey: ["portfolio-accounts"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreatePortfolioEntryDto) => createPortfolioEntry(dto),
    onSuccess: (_data, vars) => invalidate(vars.accountId),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: string;
      dto: Partial<CreatePortfolioEntryDto>;
    }) => updatePortfolioEntry(id, dto),
    onSuccess: (_data, vars) => invalidate(vars.dto.accountId),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id }: { id: string; accountId?: string }) =>
      deletePortfolioEntry(id),
    onSuccess: (_data, vars) => invalidate(vars.accountId),
  });

  return { createMutation, updateMutation, deleteMutation };
}

export function useRecurringConfigMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["recurring-configs"] });
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateRecurringConfigDto) => createRecurringConfig(dto),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: string;
      dto: Partial<CreateRecurringConfigDto>;
    }) => updateRecurringConfig(id, dto),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteRecurringConfig(id),
    onSuccess: invalidate,
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => toggleRecurringConfig(id),
    onSuccess: invalidate,
  });

  return { createMutation, updateMutation, deleteMutation, toggleMutation };
}
