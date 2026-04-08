import type { AccountType } from "@/lib/constants/enums";

export interface Investment {
  _id: string;
  accountType: AccountType;
  month: string;
  balance: number;
  contribution: number;
  withdrawals: number;
  notes?: string;
}

export interface CreateSnapshotDto {
  accountType: AccountType;
  month: string;
  balance: number;
  contribution: number;
  withdrawals: number;
  notes?: string;
}

export interface InvestmentAccountSummary {
  accountType: AccountType;
  latestBalance: number;
  latestContribution: number;
  latestMonth: string;
}

export interface InvestmentSummary {
  accounts: InvestmentAccountSummary[];
  totalPortfolio: number;
  history: Array<{ _id: string; total: number }>;
}
