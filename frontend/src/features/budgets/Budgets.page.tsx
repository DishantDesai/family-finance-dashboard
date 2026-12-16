import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useAppDispatch, useAppSelector } from "@/store";
import { setSelectedMonth } from "@/store/slices/uiSlice";
import { PageHeader } from "@/layout/PageHeader";
import { MonthNavigator } from "@/shared/molecules/MonthNavigator/MonthNavigator";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { apiClient } from "@/lib/api/client";
import { monthLabel } from "@/lib/helpers/dates";
import { getIncome } from "@/features/income/api/income.api";
import { getExpenseStats } from "@/features/expenses/api/expenses.api";
import {
  useBudgetStatus,
  useMonthlyBudget,
  useBudgetTrend,
  useBudgetOverspend,
} from "./hooks/useBudgets";
import { MonthlyBudgetCard } from "./components/organisms/MonthlyBudgetCard";
import { BudgetHealthPanel } from "./components/organisms/BudgetHealthPanel";
import { CategorySnapshot } from "./components/organisms/CategorySnapshot";
import { SpendingTrendChart } from "./components/organisms/SpendingTrendChart";
import { OverspendHeatmap } from "./components/organisms/OverspendHeatmap";

interface Category {
  _id: string;
  name: string;
  emoji: string;
  color: string;
}

async function fetchCategories(): Promise<Category[]> {
  const res = await apiClient.get<{ data: Category[] }>("/categories");
  return res.data.data;
}

export function BudgetsPage() {
  const dispatch = useAppDispatch();
  const selectedMonth = useAppSelector((s) => s.ui.selectedMonth);

  const { data: cap, isLoading: capLoading } = useMonthlyBudget();
  const { data: budgetStatuses = [], isLoading: statusLoading } =
    useBudgetStatus(selectedMonth);
  const { data: allCategories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: fetchCategories,
  });
  const { data: trend, isLoading: trendLoading } = useBudgetTrend(6);
  const { data: overspend, isLoading: overspendLoading } = useBudgetOverspend(12);

  const { data: incomeList = [], isLoading: incomeLoading } = useQuery({
    queryKey: QUERY_KEYS.income(selectedMonth, "all", "all"),
    queryFn: () => getIncome(selectedMonth, "all", "all"),
    enabled: Boolean(selectedMonth),
  });

  // Expense stats for the selected month — grandTotal excludes excludeFromTotals,
  // matching the Transactions page definition so numbers are consistent.
  const { data: expenseStats, isLoading: expStatsLoading } = useQuery({
    queryKey: QUERY_KEYS.expenseStats(selectedMonth, selectedMonth),
    queryFn: () => getExpenseStats(selectedMonth, selectedMonth),
    enabled: Boolean(selectedMonth),
  });

  const totalIncome = useMemo(
    () => incomeList.reduce((s, i) => s + i.amount, 0),
    [incomeList]
  );

  const totalSpent = expenseStats?.grandTotal ?? 0;

  // This month's spending in yearly-budget categories stays out of the monthly cap (FFD-54).
  // Categories excluded from totals are already left out of totalSpent, so skip them here too.
  const yearlySpent = useMemo(
    () =>
      budgetStatuses
        .filter((b) => b.period === "yearly" && !b.categoryId.excludeFromTotals)
        .reduce((s, b) => s + b.monthActual, 0),
    [budgetStatuses]
  );

  const unbudgetedCategories = useMemo(() => {
    const budgeted = new Set(budgetStatuses.map((b) => b.categoryId._id));
    return allCategories.filter((c) => !budgeted.has(c._id));
  }, [budgetStatuses, allCategories]);

  const noBudgetsAtAll =
    !capLoading &&
    !statusLoading &&
    !categoriesLoading &&
    budgetStatuses.length === 0 &&
    !cap;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Budgets"
        subtitle="Monthly or yearly limits, measured against what you actually spend"
        showMonthPicker={false}
        actions={
          <MonthNavigator
            selectedMonth={selectedMonth}
            earliestMonth={null}
            onChange={(m) => dispatch(setSelectedMonth(m))}
          />
        }
      />

      {/* 1. Health panel */}
      <BudgetHealthPanel
        cap={cap}
        totalIncome={totalIncome}
        totalSpent={totalSpent}
        yearlySpent={yearlySpent}
        isLoading={capLoading || statusLoading || incomeLoading || expStatsLoading}
        monthLabel={monthLabel(selectedMonth)}
      />

      {/* Overall cap editor — keeps existing CRUD flow intact */}
      <MonthlyBudgetCard />

      {noBudgetsAtAll ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl border border-dashed border-slate-200 bg-white p-8"
        >
          <EmptyState
            title="No budgets yet"
            description="Add per-category limits below to start tracking. They are permanent — no need to set them every month."
            icon="✨"
          />
        </motion.div>
      ) : null}

      {/* 2. Category snapshot */}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-slate-700">
          Category limits
        </h2>
        <CategorySnapshot
          budgetStatuses={budgetStatuses}
          unbudgetedCategories={unbudgetedCategories}
          isLoading={statusLoading || categoriesLoading}
        />
      </section>

      {/* 3. Trend chart */}
      <SpendingTrendChart data={trend} isLoading={trendLoading} />

      {/* 4. Overspend heatmap */}
      <OverspendHeatmap data={overspend} isLoading={overspendLoading} />
    </div>
  );
}
