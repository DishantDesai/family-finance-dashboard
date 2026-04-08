import { useAppSelector } from "@/store";
import { PageHeader } from "@/layout/PageHeader";
import { useDashboard } from "./hooks/useDashboard";
import { SummaryBar } from "./components/organisms/SummaryBar";
import { MonthlyBudgetCard } from "./components/organisms/MonthlyBudgetCard";
import { IncomeVsExpenseChart } from "./components/organisms/IncomeVsExpenseChart";
import { ExpenseDonutChart } from "./components/organisms/ExpenseDonutChart";
import { GoalProgressWidget } from "./components/organisms/GoalProgressWidget";
import { RecentTransactions } from "./components/organisms/RecentTransactions";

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

      {/* KPI Summary */}
      <SummaryBar kpis={data?.kpis} loading={isLoading} />

      {/* Monthly Budget */}
      <MonthlyBudgetCard
        monthlyBudget={data?.monthlyBudget}
        trackableExpenses={trackableExpenses}
      />

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <IncomeVsExpenseChart chartHistory={data?.chartHistory} />
        <ExpenseDonutChart expensesByCategory={data?.expensesByCategory} />
      </div>

      {/* Charts row 2 + recent */}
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
