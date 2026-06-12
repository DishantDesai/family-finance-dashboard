import type { PaymentAccount } from "@/features/expenses/types/account.types";
import type { Owner, IncomeType } from "@/lib/constants/enums";

export interface Income {
  _id: string;
  amount: number;
  owner: Owner;
  type: IncomeType;
  source: string;
  date: string;
  notes?: string;
  month: string;
  goalAllocation?: number;
  accountId?: PaymentAccount | null;
}

export interface CreateIncomeDto {
  amount: number;
  owner: Owner;
  type: IncomeType;
  source: string;
  date: string;
  notes?: string;
  month: string;
  goalAllocation?: number;
  accountId?: string | null;
}
