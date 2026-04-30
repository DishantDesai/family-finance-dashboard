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

export async function getAccountSummary(id: string, month?: string): Promise<AccountSummary> {
  const params: Record<string, string> = {};
  if (month) params.month = month;
  const res = await apiClient.get<{ data: AccountSummary }>(`/accounts/${id}/summary`, { params });
  return res.data.data;
}
