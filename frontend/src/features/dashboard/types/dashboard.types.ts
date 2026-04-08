export interface KpiData {
  totalIncome: number;
  totalExpenses: number;
  totalInvestments: number;
  surplus: number;
  savingsRate: number;
  prevTotalIncome: number;
  prevTotalExpenses: number;
}

export interface MonthlyBudgetSummary {
  _id: string;
  month: string;
  totalBudget: number;
  notes: string;
}

export interface ExpenseByCategoryItem {
  _id: string;
  total: number;
  cat: { _id: string; name: string; emoji: string; color: string };
}

export interface InvestmentSnapshot {
  _id: string;
  accountType: string;
  month: string;
  balance: number;
  contribution: number;
}

export interface GoalSummary {
  _id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  priority: string;
  category: string;
  emoji: string;
  color: string;
  targetDate?: string;
  status: string;
}

export interface RecentTransaction {
  _id: string;
  amount: number;
  date: string;
  notes: string;
  month: string;
  owner?: string;
  type?: string;
  source?: string;
  categoryId?: { name: string; emoji: string; color: string };
}

export interface ChartHistoryItem {
  months: string[];
  income: Array<{ _id: { month: string; owner: string }; total: number }>;
  expenses: Array<{ _id: string; total: number }>;
}

export interface DashboardSummary {
  month: string;
  kpis: KpiData;
  monthlyBudget: MonthlyBudgetSummary | null;
  expensesByCategory: ExpenseByCategoryItem[];
  goals: GoalSummary[];
  investments: InvestmentSnapshot[];
  recentTransactions: {
    expenses: RecentTransaction[];
    income: RecentTransaction[];
  };
  chartHistory: ChartHistoryItem;
}
