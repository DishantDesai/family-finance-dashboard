import { apiClient } from "@/lib/api/client";
import type { PaymentAccount, CreateAccountDto } from "../types/account.types";

export interface AccountSummary {
  account: PaymentAccount;
  totalExpenses: number;
  totalIncome: number;
  remaining: number;
  expenseCount: number;
  incomeCount: number;
}

export async function getAccounts(): Promise<PaymentAccount[]> {
  const res = await apiClient.get<{ data: PaymentAccount[] }>("/accounts");
  return res.data.data;
}

export async function createAccount(dto: CreateAccountDto): Promise<PaymentAccount> {
  const res = await apiClient.post<{ data: PaymentAccount }>("/accounts", dto);
  return res.data.data;
}

export async function updateAccount(id: string, dto: Partial<CreateAccountDto>): Promise<PaymentAccount> {
  const res = await apiClient.put<{ data: PaymentAccount }>(`/accounts/${id}`, dto);
  return res.data.data;
}

export async function deleteAccount(id: string): Promise<void> {
  await apiClient.delete(`/accounts/${id}`);
}

export type SummaryParams =
  | { month: string; months?: never }
  | { months: string; month?: never }
  | Record<string, never>;

export async function getAccountSummary(id: string, params: SummaryParams = {}): Promise<AccountSummary> {
  const res = await apiClient.get<{ data: AccountSummary }>(`/accounts/${id}/summary`, { params });
  return res.data.data;
}

export interface CategoryBreakdownItem {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  amount: number;
  count: number;
}

export interface IncomeBreakdownItem {
  source: string;
  type: string;
  amount: number;
  count: number;
}

export interface DailyTotal {
  date: string;
  expenses: number;
  income: number;
}

export interface AccountBreakdown {
  summary: { totalExpenses: number; totalIncome: number; remaining: number };
  categoryBreakdown: CategoryBreakdownItem[];
  incomeBreakdown: IncomeBreakdownItem[];
  dailyTotals: DailyTotal[];
}

export type BreakdownParams =
  | { month: string }
  | { months: string }
  | Record<string, never>;

export async function getAccountBreakdown(
  id: string,
  params: BreakdownParams
): Promise<AccountBreakdown> {
  const res = await apiClient.get<{ data: AccountBreakdown }>(
    `/accounts/${id}/breakdown`,
    { params }
  );
  return res.data.data;
}
