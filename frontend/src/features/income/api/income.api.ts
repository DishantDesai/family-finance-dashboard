import { apiClient } from "@/lib/api/client";
import type { Owner, IncomeType } from "@/lib/constants/enums";
import type { Income, CreateIncomeDto } from "../types/income.types";

export async function getIncome(
  month?: string,
  owner?: Owner | "all",
  type?: IncomeType | "all"
): Promise<Income[]> {
  const params: Record<string, string> = {};
  if (month) params.month = month;
  if (owner && owner !== "all") params.owner = owner;
  if (type && type !== "all") params.type = type;

  const res = await apiClient.get<{ data: Income[] }>("/income", { params });
  return res.data.data;
}

export async function createIncome(dto: CreateIncomeDto): Promise<Income> {
  const res = await apiClient.post<{ data: Income }>("/income", dto);
  return res.data.data;
}

export async function updateIncome(id: string, dto: Partial<CreateIncomeDto>): Promise<Income> {
  const res = await apiClient.put<{ data: Income }>(`/income/${id}`, dto);
  return res.data.data;
}

export async function deleteIncome(id: string): Promise<void> {
  await apiClient.delete(`/income/${id}`);
}

export async function getIncomeSources(): Promise<string[]> {
  const res = await apiClient.get<{ data: string[] }>("/income/sources");
  return res.data.data;
}
