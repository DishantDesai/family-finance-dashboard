import { useMemo, useState } from "react";
import { PageHeader } from "@/layout/PageHeader";
import { MonthNavigator } from "@/shared/molecules/MonthNavigator/MonthNavigator";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { useAppDispatch, useAppSelector } from "@/store";
import { setSelectedMonth } from "@/store/slices/uiSlice";
import { useDashboard } from "./hooks/useDashboard";
import { NarrativeBanner } from "./components/organisms/NarrativeBanner";
import { FinancialHealthCard } from "./components/organisms/FinancialHealthCard";
import { ExpenseBreakdownCard } from "./components/organisms/ExpenseBreakdownCard";
import { GoalsCard } from "./components/organisms/GoalsCard";
import { IncomeSourcesCard } from "./components/organisms/IncomeSourcesCard";
import { InvestmentAccountsCard } from "./components/organisms/InvestmentAccountsCard";
import { InsightsCard } from "./components/organisms/InsightsCard";
import { TrendChartCard } from "./components/organisms/TrendChartCard";
import { StatPill } from "./components/molecules/StatPill";

type OwnerFilter = "Family" | "Dishant" | "Jhanvi";
type TimeMode = "month" | "3month" | "ytd";

const OWNER_OPTIONS: OwnerFilter[] = ["Family", "Dishant", "Jhanvi"];
const TIME_OPTIONS: { key: TimeMode; label: string }[] = [
  { key: "month", label: "This Month" },
  { key: "3month", label: "3-Month" },
  { key: "ytd", label: "YTD" },
];

export function DashboardPage() {
  const dispatch = useAppDispatch();
  const selectedMonth = useAppSelector((s) => s.ui.selectedMonth);
  const { data, isLoading } = useDashboard(selectedMonth);

  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>("Family");
  const [timeMode, setTimeMode] = useState<TimeMode>("month");

  // Owner-filtered slices (health + family totals stay family-level).
  const incomeSources = useMemo(() => {
    if (!data) return [];
    return ownerFilter === "Family"
      ? data.incomeSources
      : data.incomeSources.filter((s) => s.owner === ownerFilter);
  }, [data, ownerFilter]);

  const investmentAccounts = useMemo(() => {
    if (!data) return [];
    return ownerFilter === "Family"
      ? data.investmentAccounts
      : data.investmentAccounts.filter((a) => a.owner === ownerFilter);
  }, [data, ownerFilter]);

  // Time-mode-aware flow figures for the stat pills.
  const pillFigures = useMemo(() => {
    if (!data) return null;
    const { kpis } = data;

    if (timeMode === "3month") {
      const avg = kpis.threeMonthAvg;
      return {
        cashFlow: avg.cashFlow,
        savingsRate: avg.savingsRate,
        context: "3-mo avg",
        showDelta: false,
      };
    }
    if (timeMode === "ytd") {
      return {
        cashFlow: data.ytd.cashFlow,
        savingsRate: data.ytd.savingsRate,
        context: "year to date",
        showDelta: false,
      };
    }
    return {
      cashFlow: kpis.cashFlow,
      savingsRate: kpis.savingsRate,
      context: "vs last month",
      showDelta: true,
    };
  }, [data, timeMode]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Dashboard"
        subtitle="Your family financial overview"
        showMonthPicker={false}
        actions={
          <MonthNavigator
            selectedMonth={selectedMonth}
            earliestMonth={null}
            onChange={(m) => dispatch(setSelectedMonth(m))}
          />
        }
      />

      {/* Controls: time mode + owner filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedToggle
          options={TIME_OPTIONS.map((o) => o.label)}
          value={TIME_OPTIONS.find((o) => o.key === timeMode)?.label ?? ""}
          onChange={(label) => {
            const found = TIME_OPTIONS.find((o) => o.label === label);
            if (found) setTimeMode(found.key);
          }}
        />
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            View as
          </span>
          <SegmentedToggle
            options={OWNER_OPTIONS}
            value={ownerFilter}
            onChange={(v) => setOwnerFilter(v as OwnerFilter)}
          />
        </div>
      </div>

      {isLoading || !data || !pillFigures ? (
        <DashboardSkeleton />
      ) : (
        <>
          <NarrativeBanner narrative={data.narrative} month={data.month} />

          {/* Health card (tall) + stat pills + breakdown/goals */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
            <FinancialHealthCard
              health={data.healthScore}
              trend={data.trendData}
              budgetAdherence={data.kpis.budgetAdherence}
              netWorth={data.kpis.netWorth}
              prevNetWorth={data.kpis.prev.netWorth}
              goals={data.goalsSummary}
              overspendingFlags={data.overspendingFlags}
            />

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <StatPill
                  label="Net Worth"
                  value={data.kpis.netWorth}
                  format="currency"
                  delta={data.kpis.netWorth - data.kpis.prev.netWorth}
                  context="vs last month"
                  accent="#10b981"
                  index={0}
                />
                <StatPill
                  label="Cash Flow"
                  value={pillFigures.cashFlow}
                  format="currency"
                  delta={
                    pillFigures.showDelta
                      ? data.kpis.cashFlow - data.kpis.prev.cashFlow
                      : undefined
                  }
                  context={pillFigures.context}
                  accent="#6366f1"
                  index={1}
                />
                <StatPill
                  label="Savings Rate"
                  value={pillFigures.savingsRate}
                  format="percent"
                  delta={
                    pillFigures.showDelta
                      ? data.kpis.savingsRate - data.kpis.prev.savingsRate
                      : undefined
                  }
                  deltaUnit="pp"
                  context={pillFigures.context}
                  accent="#f59e0b"
                  index={2}
                />
                <StatPill
                  label="Budget Adherence"
                  value={data.kpis.budgetAdherence}
                  format="percent"
                  context={data.kpis.budgetAdherence <= 100 ? "under budget" : "over budget"}
                  valueColor={data.kpis.budgetAdherence <= 100 ? "#059669" : "#e11d48"}
                  accent="#ec4899"
                  index={3}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <ExpenseBreakdownCard
                  breakdown={data.expenseBreakdown}
                  split={data.needsWantsSplit}
                />
                <GoalsCard goals={data.goalsSummary} />
              </div>
            </div>
          </div>

          {/* Income + investments */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <IncomeSourcesCard sources={incomeSources} />
            <InvestmentAccountsCard accounts={investmentAccounts} />
          </div>

          {/* Trend charts */}
          <TrendChartCard trend={data.trendData} />

          {/* Insights */}
          <InsightsCard
            kpis={data.kpis}
            trend={data.trendData}
            overspendingFlags={data.overspendingFlags}
            goals={data.goalsSummary}
          />
        </>
      )}
    </div>
  );
}

function SegmentedToggle({
  options,
  value,
  onChange,
}: {
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          aria-pressed={value === opt}
          className={[
            "rounded-full px-3.5 py-1.5 text-sm font-medium transition-all",
            value === opt
              ? "bg-indigo-600 text-white shadow"
              : "text-slate-600 hover:bg-white",
          ].join(" ")}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-20 rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
        <Skeleton className="h-[420px] rounded-2xl" />
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
      <Skeleton className="h-80 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}
