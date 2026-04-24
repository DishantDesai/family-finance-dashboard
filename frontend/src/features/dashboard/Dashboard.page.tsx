import { useAppSelector } from "@/store";
import { PageHeader } from "@/layout/PageHeader";
import { useDashboard } from "./hooks/useDashboard";
import { SummaryBar } from "./components/organisms/SummaryBar";
import { MonthlyBudgetCard } from "./components/organisms/MonthlyBudgetCard";
import { IncomeVsExpenseChart } from "./components/organisms/IncomeVsExpenseChart";
import { ExpenseDonutChart } from "./components/organisms/ExpenseDonutChart";
import { GoalProgressWidget } from "./components/organisms/GoalProgressWidget";
import { RecentTransactions } from "./components/organisms/RecentTransactions";
import { FinancialHealthScore } from "./components/organisms/FinancialHealthScore";

export function DashboardPage() {
  const selectedMonth = useAppSelector((s) => s.ui.selectedMonth);
  const { data, isLoading } = useDashboard(selectedMonth);

  const familySupportTotal = data?.expensesByCategory
    .filter((e) => e.cat?.name === "Family Support")
    .reduce((s, e) => s + e.total, 0) ?? 0;

  const trackableExpenses = (data?.kpis.totalExpenses ?? 0) - familySupportTotal;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle="Your family financial overview" />

      {/* KPI row — animated stagger */}
      <SummaryBar kpis={data?.kpis} loading={isLoading} />

      {/* Second row: Budget (wide) + Health Score (narrow) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5">
        <MonthlyBudgetCard
          monthlyBudget={data?.monthlyBudget}
          trackableExpenses={trackableExpenses}
        />
        <FinancialHealthScore
          kpis={data?.kpis}
          monthlyBudget={data?.monthlyBudget}
          goals={data?.goals}
          trackableExpenses={trackableExpenses}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <IncomeVsExpenseChart chartHistory={data?.chartHistory} />
        <ExpenseDonutChart expensesByCategory={data?.expensesByCategory} />
      </div>

      {/* Goals + Recent transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GoalProgressWidget goals={data?.goals} />
        <RecentTransactions
          expenses={data?.recentTransactions.expenses}
          income={data?.recentTransactions.income}
        />
      </div>
    </div>
  );
}
