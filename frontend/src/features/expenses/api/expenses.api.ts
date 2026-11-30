import { apiClient } from "@/lib/api/client";
import type { Owner } from "@/lib/constants/enums";
import type { Expense, CreateExpenseDto } from "../types/expense.types";

export interface ExpenseStatCategory {
  categoryId: string;
  name: string;
  emoji: string;
  color: string;
  total: number;
  excludeFromTotals: boolean;
}

export interface ExpenseStatMonth {
  month: string;
  total: number;
  excludedTotal: number;
  categories: ExpenseStatCategory[];
}

export interface ExpenseStats {
  monthlyTotals: ExpenseStatMonth[];
  grandTotal: number;
  avgMonthly: number;
  familySupportTotal: number;
  familySupportAvg: number;
  earliestMonth: string | null;
}

export async function getExpenses(
  month?: string,
  owner?: Owner | "all",
  categoryId?: string | null,
  accountId?: string | null
): Promise<Expense[]> {
  const params: Record<string, string> = {};
  if (month) params.month = month;
  if (owner && owner !== "all") params.owner = owner;
  if (categoryId) params.categoryId = categoryId;
  if (accountId) params.accountId = accountId;

  const res = await apiClient.get<{ data: Expense[] }>("/expenses", { params });
  return res.data.data;
}

export async function createExpense(dto: CreateExpenseDto): Promise<Expense> {
  const res = await apiClient.post<{ data: Expense }>("/expenses", dto);
  return res.data.data;
}

export async function updateExpense(id: string, dto: Partial<CreateExpenseDto>): Promise<Expense> {
  const res = await apiClient.put<{ data: Expense }>(`/expenses/${id}`, dto);
  return res.data.data;
}

export async function deleteExpense(id: string): Promise<void> {
  await apiClient.delete(`/expenses/${id}`);
}

export async function getExpenseStats(
  from?: string,
  to?: string,
  owner?: string
): Promise<ExpenseStats> {
  const params: Record<string, string> = {};
  if (from) params.from = from;
  if (to) params.to = to;
  if (owner && owner !== "all") params.owner = owner;
  const res = await apiClient.get<{ data: ExpenseStats }>("/expenses/stats", { params });
  return res.data.data;
}

export async function getRecurringExpenses(): Promise<Expense[]> {
  const res = await apiClient.get<{ data: Expense[] }>("/expenses/recurring");
  return res.data.data;
}

export async function getMonthlyTotals(month: string): Promise<Array<{ _id: string; total: number }>> {
  const res = await apiClient.get<{ data: Array<{ _id: string; total: number }> }>(
    "/expenses/monthly-totals",
    { params: { month } }
  );
  return res.data.data;
}

export interface CarryForwardResult {
  month: string;
  totalIncome: number;
  regularExpenses: number;
  familySupport: number;
  carryForward: number;
}

export async function getCarryForward(month: string): Promise<CarryForwardResult> {
  const res = await apiClient.get<{ data: CarryForwardResult }>("/expenses/carry-forward", {
    params: { month },
  });
  return res.data.data;
}
