export type ExpenseType = "need" | "want";
export type HealthGrade = "A" | "B" | "C" | "D" | "F";
export type OverspendSeverity = "flag" | "warning" | "alert";

export interface KpiSnapshot {
  totalIncome: number;
  totalExpenses: number;
  cashFlow: number;
  savingsRate: number;
  netWorth: number;
  budgetAdherence: number;
}

export interface ThreeMonthAvg {
  totalIncome: number;
  totalExpenses: number;
  cashFlow: number;
  savingsRate: number;
}

export interface DashboardKpis extends KpiSnapshot {
  prev: KpiSnapshot;
  threeMonthAvg: ThreeMonthAvg;
}

export interface HealthScore {
  overall: number;
  grade: HealthGrade;
  savings: number;
  budget: number;
  goals: number;
  networth: number;
  weights: { savings: number; budget: number; goals: number; networth: number };
}

export interface NeedsWantsSplit {
  needsAmount: number;
  wantsAmount: number;
  savingsInvestmentAmount: number;
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
  targets: { needs: number; wants: number; savings: number };
}

export interface ExpenseBreakdownItem {
  categoryId: string;
  categoryName: string;
  emoji: string;
  color: string;
  expenseType: ExpenseType;
  actual: number;
  budgeted: number;
  /** yearly: `budgeted` is the yearly limit, and variance/overspent use the year so far (FFD-54). */
  budgetPeriod: "monthly" | "yearly";
  variance: number;
  overspent: boolean;
}

export interface OverspendingFlag {
  categoryName: string;
  emoji: string;
  /** For a yearly budget, the year so far. */
  actual: number;
  budgeted: number;
  budgetPeriod: "monthly" | "yearly";
  triggers: string[];
  severity: OverspendSeverity;
}

export interface GoalSummaryItem {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string | null;
  progress: number;
  requiredMonthlyPace: number;
  onTrack: boolean;
}

export interface InvestmentAccountItem {
  accountId: string;
  name: string;
  type: string;
  owner: string;
  latestBalance: number;
}

export interface IncomeSourceItem {
  source: string;
  owner: string;
  amount: number;
}

export interface TrendData {
  months: string[];
  income: number[];
  expenses: number[];
  savingsRate: number[];
  netWorth: number[];
}

export interface BestMonthResult {
  current: { month: string; cashFlow: number } | null;
  best: { month: string; cashFlow: number } | null;
}

export interface YtdSummary {
  totalIncome: number;
  totalExpenses: number;
  cashFlow: number;
  savingsRate: number;
  netWorth: number;
  months: string[];
}

export interface DashboardSummary {
  month: string;
  narrative: string;
  kpis: DashboardKpis;
  healthScore: HealthScore;
  needsWantsSplit: NeedsWantsSplit;
  expenseBreakdown: ExpenseBreakdownItem[];
  overspendingFlags: OverspendingFlag[];
  goalsSummary: GoalSummaryItem[];
  investmentAccounts: InvestmentAccountItem[];
  incomeSources: IncomeSourceItem[];
  trendData: TrendData;
  ytd: YtdSummary;
}
