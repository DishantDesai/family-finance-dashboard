import { apiClient } from "@/lib/api/client";
import type { AccountType } from "@/lib/constants/enums";
import type { Investment, InvestmentSummary, CreateSnapshotDto } from "../types/investment.types";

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
