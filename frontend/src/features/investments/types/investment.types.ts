import type { AccountType } from "@/lib/constants/enums";

// ---------------------------------------------------------------------------
// Legacy Investment snapshot types — retained for compat with the dashboard
// summary endpoint and any pages that still consume the old shape.
// ---------------------------------------------------------------------------

export interface Investment {
  _id: string;
  accountType: AccountType;
  month: string;
  balance: number;
  contribution: number;
  withdrawals: number;
  notes?: string;
  employer_match?: number;
  contribution_type?: "regular" | "bonus";
}

export interface CreateSnapshotDto {
  accountType: AccountType;
  month: string;
  balance: number;
  contribution: number;
  withdrawals: number;
  notes?: string;
  employer_match?: number;
  contribution_type?: "regular" | "bonus";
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

export type InvestmentOwner = "Dishant" | "Jhanvi" | "Family";

// ---------------------------------------------------------------------------
// Legacy GIC / SavingsAccount types — retained until consumers migrate to the
// PortfolioAccount model. Newly authored code should prefer PortfolioAccount.
// ---------------------------------------------------------------------------

export interface GIC {
  _id: string;
  owner: "Dishant" | "Jhanvi";
  institution: string;
  principal: number;
  interestRate: number;
  termMonths: number;
  startDate: string;
  maturityDate: string;
  autoRenew: boolean;
  status: "active" | "matured" | "redeemed";
  notes?: string;
  projectedValue: number;
  daysUntilMaturity: number;
}

export interface CreateGICDto {
  owner: "Dishant" | "Jhanvi";
  institution: string;
  principal: number;
  interestRate: number;
  termMonths: number;
  startDate: string;
  maturityDate: string;
  autoRenew?: boolean;
  notes?: string;
}

export interface SavingsAccount {
  _id: string;
  owner: "Dishant" | "Jhanvi";
  institution: string;
  name: string;
  isActive: boolean;
}

export interface CreateSavingsAccountDto {
  owner: "Dishant" | "Jhanvi";
  institution: string;
  name: string;
}

export interface SavingsSnapshot {
  _id: string;
  accountId: string;
  month: string;
  balance: number;
}

export interface ContributionRoom {
  _id: string;
  accountType: string;
  year: number;
  annualLimit: number;
  cumulativeRoom: number;
}

export interface UpsertContributionRoomDto {
  accountType: string;
  year: number;
  annualLimit: number;
  cumulativeRoom: number;
}

export interface InvestmentGoal {
  _id: string;
  accountType: string;
  targetAmount: number;
  targetDate: string;
  notes?: string;
}

export interface UpsertInvestmentGoalDto {
  accountType: string;
  targetAmount: number;
  targetDate: string;
  notes?: string;
}

export interface OwnerTotals {
  investments: number;
  gics: number;
  gicsProjected: number;
  savings: number;
  total: number;
}

export interface TotalSavingsSummary {
  month: string;
  investmentTotal: number;
  gicTotal: number;
  gicProjectedTotal: number;
  savingsTotal: number;
  totalSavings: number;
  gicsMaturityAlerts: GIC[];
  byOwner: {
    Dishant: OwnerTotals;
    Jhanvi: OwnerTotals;
  };
}

// ---------------------------------------------------------------------------
// New consolidated portfolio model — PortfolioAccount + PortfolioEntry +
// RecurringConfig. All new investments/savings UI should use these types.
// ---------------------------------------------------------------------------

export type PortfolioAccountType = "registered" | "gic" | "savings";
export type PortfolioOwner = "Dishant" | "Jhanvi";
export type RegisteredSubtype = "TFSA" | "RRSP" | "FHSA";
export type EntryType =
  | "balance_snapshot"
  | "contribution"
  | "employer_match"
  | "bonus_contribution"
  | "withdrawal";
export type RecurringFrequency = "weekly" | "biweekly" | "monthly";
export type RecurringEntryType =
  | "contribution"
  | "employer_match"
  | "bonus_contribution"
  | "withdrawal";

export interface GICDetails {
  principal: number;
  interestRate: number;
  termMonths: number;
  startDate: string;
  maturityDate: string;
  autoRenew: boolean;
  status: "active" | "matured" | "redeemed";
}

export interface PortfolioAccount {
  _id: string;
  type: PortfolioAccountType;
  owner: PortfolioOwner;
  name: string;
  institution?: string;
  accountSubtype?: RegisteredSubtype;
  gic?: GICDetails;
  isActive: boolean;
  // computed by backend (gic only):
  projectedValue?: number;
  daysUntilMaturity?: number;
}

export interface PortfolioEntry {
  _id: string;
  accountId: string;
  month: string;
  date: string;
  type: EntryType;
  amount: number;
  recurringConfigId?: string;
  notes?: string;
}

export interface RecurringConfig {
  _id: string;
  accountId: string;
  entryType: RecurringEntryType;
  amount: number;
  frequency: RecurringFrequency;
  dayOfMonth?: number;
  dayOfWeek?: number;
  startDate: string;
  endDate?: string;
  nextRunDate: string;
  lastRunDate?: string;
  isActive: boolean;
  notes?: string;
}

export interface AccountSummaryItem {
  account: PortfolioAccount;
  latestBalance: number;
  monthContributions: number;
  monthEmployerMatch: number;
  ytdContributions: number;
}

export interface PortfolioSummary {
  month: string;
  accounts: AccountSummaryItem[];
  investmentTotal: number;
  gicTotal: number;
  savingsTotal: number;
  totalSavings: number;
  gicsMaturityAlerts: PortfolioAccount[];
  byOwner: {
    Dishant: { investments: number; gics: number; savings: number; total: number };
    Jhanvi: { investments: number; gics: number; savings: number; total: number };
  };
}

// DTOs ----------------------------------------------------------------------

export interface CreatePortfolioAccountDto {
  type: PortfolioAccountType;
  owner: PortfolioOwner;
  name: string;
  institution?: string;
  accountSubtype?: RegisteredSubtype;
  gic?: Omit<GICDetails, "status"> & { status?: GICDetails["status"] };
}

export interface CreatePortfolioEntryDto {
  accountId: string;
  date: string;
  type: EntryType;
  amount: number;
  notes?: string;
}

export interface CreateRecurringConfigDto {
  accountId: string;
  entryType: RecurringEntryType;
  amount: number;
  frequency: RecurringFrequency;
  dayOfMonth?: number;
  dayOfWeek?: number;
  startDate: string;
  endDate?: string;
  notes?: string;
}
