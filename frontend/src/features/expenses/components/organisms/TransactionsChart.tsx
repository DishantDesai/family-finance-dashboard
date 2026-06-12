import { motion } from "framer-motion";
import { ExpenseChart } from "./ExpenseChart";
import { IncomeChart } from "@/features/income/components/organisms/IncomeChart";
import type { Period } from "@/lib/helpers/periods";
import type { Expense } from "../../types/expense.types";
import type { ExpenseStats } from "../../api/expenses.api";
import type { IncomeStats } from "@/features/income/api/income.api";

export type ChartTab = "expense" | "income";

interface TransactionsChartProps {
  tab: ChartTab;
  onTabChange: (tab: ChartTab) => void;
  expenseStats?: ExpenseStats;
  incomeStats?: IncomeStats;
  monthExpenses: Expense[];
  period: Period;
  onPeriodChange: (p: Period) => void;
  activeCategoryId?: string | null;
  onCategoryClick?: (categoryId: string | null) => void;
}

function ChartTabToggle({
  tab,
  onChange,
}: {
  tab: ChartTab;
  onChange: (t: ChartTab) => void;
}) {
  return (
    <div className="relative inline-grid grid-cols-2 gap-1 p-1 rounded-full bg-slate-100/80 border border-slate-200/80">
      {(["expense", "income"] as ChartTab[]).map((t) => {
        const active = tab === t;
        const isIncome = t === "income";
        return (
          <button
            key={t}
            type="button"
            onClick={() => onChange(t)}
            className="relative z-10 px-4 py-1.5 text-xs font-semibold transition-colors min-w-[88px]"
          >
            {active && (
              <motion.div
                layoutId="chart-tab-bg"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
                className={[
                  "absolute inset-0 rounded-full shadow-sm",
                  isIncome
                    ? "bg-gradient-to-r from-emerald-500 to-emerald-600"
                    : "bg-gradient-to-r from-indigo-500 to-indigo-600",
                ].join(" ")}
              />
            )}
            <span
              className={[
                "relative z-10 flex items-center justify-center gap-1",
                active ? "text-white" : "text-slate-500",
              ].join(" ")}
            >
              <span>{isIncome ? "↑" : "↓"}</span>
              {isIncome ? "Income" : "Expense"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TransactionsChart({
  tab,
  onTabChange,
  expenseStats,
  incomeStats,
  monthExpenses,
  period,
  onPeriodChange,
  activeCategoryId,
  onCategoryClick,
}: TransactionsChartProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-700">
          {tab === "income" ? "Income Insights" : "Expense Insights"}
        </p>
        <ChartTabToggle tab={tab} onChange={onTabChange} />
      </div>

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {tab === "expense" && expenseStats ? (
          <ExpenseChart
            stats={expenseStats}
            monthExpenses={monthExpenses}
            period={period}
            onPeriodChange={onPeriodChange}
            activeCategoryId={activeCategoryId}
            onCategoryClick={onCategoryClick}
          />
        ) : tab === "income" && incomeStats ? (
          <IncomeChart
            stats={incomeStats}
            period={period}
            onPeriodChange={onPeriodChange}
          />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white h-72 flex items-center justify-center text-slate-400 text-sm">
            No data
          </div>
        )}
      </motion.div>
    </div>
  );
}
