import { apiClient } from "@/lib/api/client";
import type { AccountType } from "@/lib/constants/enums";
import type {
  Investment,
  InvestmentSummary,
  CreateSnapshotDto,
  GIC,
  CreateGICDto,
  SavingsAccount,
  CreateSavingsAccountDto,
  SavingsSnapshot,
  ContributionRoom,
  UpsertContributionRoomDto,
  InvestmentGoal,
  UpsertInvestmentGoalDto,
  TotalSavingsSummary,
  PortfolioAccount,
  PortfolioAccountType,
  PortfolioOwner,
  PortfolioEntry,
  PortfolioSummary,
  RecurringConfig,
  CreatePortfolioAccountDto,
  CreatePortfolioEntryDto,
  CreateRecurringConfigDto,
} from "../types/investment.types";

export async function getInvestments(
  accountType?: AccountType | "all",
  fromMonth?: string,
  toMonth?: string
): Promise<Investment[]> {
  const params: Record<string, string> = {};
  if (accountType && accountType !== "all") params.accountType = accountType;
  if (fromMonth) params.fromMonth = fromMonth;
  if (toMonth) params.toMonth = toMonth;

  const res = await apiClient.get<{ data: Investment[] }>("/investments", { params });
  return res.data.data;
}

export async function getInvestmentSummary(): Promise<InvestmentSummary> {
  const res = await apiClient.get<{ data: InvestmentSummary }>("/investments/summary");
  return res.data.data;
}

export async function createSnapshot(dto: CreateSnapshotDto): Promise<Investment> {
  const res = await apiClient.post<{ data: Investment }>("/investments", dto);
  return res.data.data;
}

export async function updateSnapshot(id: string, dto: Partial<CreateSnapshotDto>): Promise<Investment> {
  const res = await apiClient.put<{ data: Investment }>(`/investments/${id}`, dto);
  return res.data.data;
}

export async function deleteSnapshot(id: string): Promise<void> {
  await apiClient.delete(`/investments/${id}`);
}

// ---------------------------------------------------------------------------
// GICs
// ---------------------------------------------------------------------------
export async function getGICs(): Promise<GIC[]> {
  const res = await apiClient.get<{ data: GIC[] }>("/gics");
  return res.data.data;
}

export async function createGIC(dto: CreateGICDto): Promise<GIC> {
  const res = await apiClient.post<{ data: GIC }>("/gics", dto);
  return res.data.data;
}

export async function updateGIC(id: string, dto: Partial<CreateGICDto>): Promise<GIC> {
  const res = await apiClient.put<{ data: GIC }>(`/gics/${id}`, dto);
  return res.data.data;
}

export async function deleteGIC(id: string): Promise<void> {
  await apiClient.delete(`/gics/${id}`);
}

// ---------------------------------------------------------------------------
// Savings Accounts
// ---------------------------------------------------------------------------
export async function getSavingsAccounts(): Promise<SavingsAccount[]> {
  const res = await apiClient.get<{ data: SavingsAccount[] }>("/savings-accounts");
  return res.data.data;
}

export async function createSavingsAccount(dto: CreateSavingsAccountDto): Promise<SavingsAccount> {
  const res = await apiClient.post<{ data: SavingsAccount }>("/savings-accounts", dto);
  return res.data.data;
}

export async function updateSavingsAccount(
  id: string,
  dto: Partial<CreateSavingsAccountDto>
): Promise<SavingsAccount> {
  const res = await apiClient.put<{ data: SavingsAccount }>(`/savings-accounts/${id}`, dto);
  return res.data.data;
}

export async function deleteSavingsAccount(id: string): Promise<void> {
  await apiClient.delete(`/savings-accounts/${id}`);
}

export async function upsertSavingsSnapshot(
  accountId: string,
  month: string,
  balance: number
): Promise<SavingsSnapshot> {
  const res = await apiClient.post<{ data: SavingsSnapshot }>(
    `/savings-accounts/${accountId}/snapshot`,
    { month, balance }
  );
  return res.data.data;
}

export async function getSavingsSnapshots(accountId: string): Promise<SavingsSnapshot[]> {
  const res = await apiClient.get<{ data: SavingsSnapshot[] }>(
    `/savings-accounts/${accountId}/snapshots`
  );
  return res.data.data;
}

// ---------------------------------------------------------------------------
// Contribution Rooms
// ---------------------------------------------------------------------------
export async function getContributionRooms(year?: number): Promise<ContributionRoom[]> {
  const params: Record<string, string> = {};
  if (year !== undefined) params.year = String(year);
  const res = await apiClient.get<{ data: ContributionRoom[] }>("/contribution-rooms", { params });
  return res.data.data;
}

export async function upsertContributionRoom(
  dto: UpsertContributionRoomDto
): Promise<ContributionRoom> {
  const res = await apiClient.post<{ data: ContributionRoom }>("/contribution-rooms", dto);
  return res.data.data;
}

export async function deleteContributionRoom(id: string): Promise<void> {
  await apiClient.delete(`/contribution-rooms/${id}`);
}

// ---------------------------------------------------------------------------
// Investment Goals
// ---------------------------------------------------------------------------
export async function getInvestmentGoals(): Promise<InvestmentGoal[]> {
  const res = await apiClient.get<{ data: InvestmentGoal[] }>("/investment-goals");
  return res.data.data;
}

export async function upsertInvestmentGoal(
  dto: UpsertInvestmentGoalDto
): Promise<InvestmentGoal> {
  const res = await apiClient.post<{ data: InvestmentGoal }>("/investment-goals", dto);
  return res.data.data;
}

export async function deleteInvestmentGoal(id: string): Promise<void> {
  await apiClient.delete(`/investment-goals/${id}`);
}

// ---------------------------------------------------------------------------
// Total Summary
// ---------------------------------------------------------------------------
export async function getTotalSavingsSummary(month: string): Promise<TotalSavingsSummary> {
  const res = await apiClient.get<{ data: TotalSavingsSummary }>(
    "/investments/total-summary",
    { params: { month } }
  );
  return res.data.data;
}

// ---------------------------------------------------------------------------
// Portfolio Accounts (new consolidated model)
// ---------------------------------------------------------------------------
export async function getPortfolioAccounts(params?: {
  type?: PortfolioAccountType;
  owner?: PortfolioOwner;
}): Promise<PortfolioAccount[]> {
  const res = await apiClient.get<{ data: PortfolioAccount[] }>(
    "/portfolio-accounts",
    { params }
  );
  return res.data.data;
}

export async function createPortfolioAccount(
  dto: CreatePortfolioAccountDto
): Promise<PortfolioAccount> {
  const res = await apiClient.post<{ data: PortfolioAccount }>(
    "/portfolio-accounts",
    dto
  );
  return res.data.data;
}

export async function updatePortfolioAccount(
  id: string,
  dto: Partial<CreatePortfolioAccountDto>
): Promise<PortfolioAccount> {
  const res = await apiClient.put<{ data: PortfolioAccount }>(
    `/portfolio-accounts/${id}`,
    dto
  );
  return res.data.data;
}

export async function deletePortfolioAccount(id: string): Promise<void> {
  await apiClient.delete(`/portfolio-accounts/${id}`);
}

// ---------------------------------------------------------------------------
// Portfolio Entries
// ---------------------------------------------------------------------------
export async function getEntriesByAccount(
  accountId: string,
  params?: { month?: string; from?: string; to?: string }
): Promise<PortfolioEntry[]> {
  const res = await apiClient.get<{ data: PortfolioEntry[] }>(
    `/portfolio-accounts/${accountId}/entries`,
    { params }
  );
  return res.data.data;
}

export async function createPortfolioEntry(
  dto: CreatePortfolioEntryDto
): Promise<PortfolioEntry> {
  const res = await apiClient.post<{ data: PortfolioEntry }>(
    "/portfolio-entries",
    dto
  );
  return res.data.data;
}

export async function updatePortfolioEntry(
  id: string,
  dto: Partial<CreatePortfolioEntryDto>
): Promise<PortfolioEntry> {
  const res = await apiClient.put<{ data: PortfolioEntry }>(
    `/portfolio-entries/${id}`,
    dto
  );
  return res.data.data;
}

export async function deletePortfolioEntry(id: string): Promise<void> {
  await apiClient.delete(`/portfolio-entries/${id}`);
}

export async function getPortfolioSummary(
  month: string
): Promise<PortfolioSummary> {
  const res = await apiClient.get<{ data: PortfolioSummary }>(
    "/portfolio-entries/summary",
    { params: { month } }
  );
  return res.data.data;
}

// ---------------------------------------------------------------------------
// Recurring Configs
// ---------------------------------------------------------------------------
export async function getRecurringConfigs(params?: {
  accountId?: string;
  isActive?: boolean;
}): Promise<RecurringConfig[]> {
  const res = await apiClient.get<{ data: RecurringConfig[] }>(
    "/recurring-configs",
    { params }
  );
  return res.data.data;
}

export async function createRecurringConfig(
  dto: CreateRecurringConfigDto
): Promise<RecurringConfig> {
  const res = await apiClient.post<{ data: RecurringConfig }>(
    "/recurring-configs",
    dto
  );
  return res.data.data;
}

export async function updateRecurringConfig(
  id: string,
  dto: Partial<CreateRecurringConfigDto>
): Promise<RecurringConfig> {
  const res = await apiClient.put<{ data: RecurringConfig }>(
    `/recurring-configs/${id}`,
    dto
  );
  return res.data.data;
}

export async function deleteRecurringConfig(id: string): Promise<void> {
  await apiClient.delete(`/recurring-configs/${id}`);
}

export async function toggleRecurringConfig(
  id: string
): Promise<RecurringConfig> {
  const res = await apiClient.patch<{ data: RecurringConfig }>(
    `/recurring-configs/${id}/toggle`
  );
  return res.data.data;
}
