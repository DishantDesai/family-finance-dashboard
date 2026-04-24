import { apiClient } from "@/lib/api/client";
import type { PaymentAccount, CreateAccountDto } from "../types/account.types";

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
