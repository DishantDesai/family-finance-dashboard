import { apiClient } from "@/lib/api/client";
import type {
  Budget,
  BudgetStatus,
  MonthlyBudget,
  UpsertBudgetDto,
  SetMonthlyBudgetDto,
} from "../types/budget.types";

export async function getBudgets(month?: string): Promise<Budget[]> {
  const params: Record<string, string> = {};
  if (month) params.month = month;
  const res = await apiClient.get<{ data: Budget[] }>("/budgets", { params });
  return res.data.data;
}

export async function upsertBudget(dto: UpsertBudgetDto): Promise<Budget> {
  const res = await apiClient.post<{ data: Budget }>("/budgets", dto);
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

export async function getMonthlyBudget(month: string): Promise<MonthlyBudget | null> {
  const res = await apiClient.get<{ data: MonthlyBudget | null }>("/budgets/monthly", {
    params: { month },
  });
  return res.data.data;
}

export async function setMonthlyBudget(dto: SetMonthlyBudgetDto): Promise<MonthlyBudget> {
  const res = await apiClient.post<{ data: MonthlyBudget }>("/budgets/monthly", dto);
  return res.data.data;
}
