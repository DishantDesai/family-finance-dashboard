import { apiClient } from "@/lib/api/client";
import type {
  Budget,
  BudgetStatus,
  MonthlyBudget,
  UpsertBudgetDto,
  SetMonthlyBudgetDto,
  TrendResponse,
  OverspendResponse,
} from "../types/budget.types";

export async function getBudgets(): Promise<Budget[]> {
  const res = await apiClient.get<{ data: Budget[] }>("/budgets");
  return res.data.data;
}

export async function upsertBudget(dto: UpsertBudgetDto): Promise<Budget> {
  const res = await apiClient.post<{ data: Budget }>("/budgets", dto);
  return res.data.data;
}

export async function updateBudget(
  id: string,
  dto: Partial<UpsertBudgetDto>
): Promise<Budget> {
  const res = await apiClient.put<{ data: Budget }>(`/budgets/${id}`, dto);
  return res.data.data;
}

export async function deleteBudget(id: string): Promise<void> {
  await apiClient.delete(`/budgets/${id}`);
}

export async function getBudgetStatus(month: string): Promise<BudgetStatus[]> {
  const res = await apiClient.get<{ data: BudgetStatus[] }>("/budgets/status", {
    params: { month },
  });
  return res.data.data;
}

export async function getMonthlyBudget(): Promise<MonthlyBudget | null> {
  const res = await apiClient.get<{ data: MonthlyBudget | null }>(
    "/budgets/monthly"
  );
  return res.data.data;
}

export async function setMonthlyBudget(
  dto: SetMonthlyBudgetDto
): Promise<MonthlyBudget> {
  const res = await apiClient.post<{ data: MonthlyBudget }>(
    "/budgets/monthly",
    dto
  );
  return res.data.data;
}

export async function getBudgetTrend(months = 6): Promise<TrendResponse> {
  const res = await apiClient.get<{ data: TrendResponse }>("/budgets/trend", {
    params: { months: String(months) },
  });
  return res.data.data;
}

export async function getBudgetOverspend(
  months = 12
): Promise<OverspendResponse> {
  const res = await apiClient.get<{ data: OverspendResponse }>(
    "/budgets/overspend",
    { params: { months: String(months) } }
  );
  return res.data.data;
}
