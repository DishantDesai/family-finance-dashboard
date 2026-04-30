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
  accountId?: string | null;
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
