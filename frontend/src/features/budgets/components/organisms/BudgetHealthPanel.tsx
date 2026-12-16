import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Wallet, Coins, Target } from "lucide-react";
import { formatCAD, formatCADCompact } from "@/lib/helpers/currency";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import type { MonthlyBudget } from "../../types/budget.types";

interface BudgetHealthPanelProps {
  cap: MonthlyBudget | null | undefined;
  totalIncome: number;
  totalSpent: number;
  /**
   * This month's spending in yearly-budget categories (FFD-54). It doesn't count toward the
   * monthly cap, but it is still spending, so savings include it.
   */
  yearlySpent: number;
  isLoading: boolean;
  monthLabel: string;
}

/**
 * Hero panel: animated donut showing % of cap used + a trio of stat chips.
 * Visual intent: a glass card with a soft purple→indigo gradient mesh,
 * a single ring chart on the left, three glassy stat chips on the right,
 * and a savings-rate ribbon at the bottom that flips green/red.
 */
export function BudgetHealthPanel({
  cap,
  totalIncome,
  totalSpent,
  yearlySpent,
  isLoading,
  monthLabel,
}: BudgetHealthPanelProps) {
  const capSpent = Math.max(0, totalSpent - yearlySpent);

  const capAmount = cap?.totalBudget ?? 0;
  const utilizationPct =
    capAmount > 0 ? Math.min(999, (capSpent / capAmount) * 100) : 0;
  const ringPct = Math.min(100, utilizationPct);

  const savings = totalIncome - totalSpent;
  const savingsRate = totalIncome > 0 ? (savings / totalIncome) * 100 : 0;
  const savingsPositive = savings >= 0;

  const incomeCoversBudget = totalIncome >= capAmount && capAmount > 0;

  // Ring color shifts with utilization
  const ringColor =
    utilizationPct >= 100
      ? "#f43f5e" // rose
      : utilizationPct >= 85
      ? "#f59e0b" // amber
      : "#10b981"; // emerald

  // SVG ring geometry
  const size = 168;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (ringPct / 100) * circumference;

  if (isLoading) {
    return <Skeleton className="h-56 rounded-2xl" />;
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      aria-labelledby="budget-health-title"
    >

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center">
        {/* Ring chart */}
        <div className="flex flex-col items-center gap-2">
          <div className="relative" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke="currentColor"
                className="text-slate-200"
                strokeWidth={stroke}
                fill="none"
              />
              <motion.circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={ringColor}
                strokeWidth={stroke}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold tabular-nums text-slate-900">
                {Math.round(utilizationPct)}%
              </span>
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                of cap used
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            {monthLabel}
          </p>
          {yearlySpent > 0 && (
            <p className="max-w-[12rem] text-center text-[11px] text-slate-400">
              Not counting {formatCAD(yearlySpent)} in yearly budgets
            </p>
          )}
        </div>

        {/* Stat chips */}
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <StatChip
            icon={<Coins className="h-4 w-4" />}
            label="Income"
            value={formatCAD(totalIncome)}
            tone="indigo"
          />
          <StatChip
            icon={<Target className="h-4 w-4" />}
            label="Budget Cap"
            value={capAmount > 0 ? formatCAD(capAmount) : "Not set"}
            tone="purple"
          />
          <StatChip
            icon={<Wallet className="h-4 w-4" />}
            label={yearlySpent > 0 ? "Spent vs cap" : "Actual Spent"}
            value={formatCAD(capSpent)}
            tone={
              utilizationPct >= 100
                ? "rose"
                : utilizationPct >= 85
                ? "amber"
                : "emerald"
            }
          />
        </div>
      </div>

      {/* Savings + income-covers-budget ribbon */}
      <div className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div
          className={[
            "flex items-center gap-3 rounded-xl border p-4",
            savingsPositive
              ? "border-emerald-200 bg-emerald-50"
              : "border-rose-200 bg-rose-50",
          ].join(" ")}
        >
          {savingsPositive ? (
            <TrendingUp className="h-5 w-5 text-emerald-600" />
          ) : (
            <TrendingDown className="h-5 w-5 text-rose-600" />
          )}
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">
              Savings this month
            </p>
            <p
              className={[
                "text-lg font-semibold tabular-nums",
                savingsPositive
                  ? "text-emerald-700"
                  : "text-rose-700",
              ].join(" ")}
            >
              {formatCAD(savings)}{" "}
              <span className="text-xs font-medium opacity-70">
                ({Math.round(savingsRate)}%)
              </span>
            </p>
          </div>
        </div>

        <div
          className={[
            "flex items-center gap-3 rounded-xl border p-4",
            incomeCoversBudget
              ? "border-emerald-200 bg-emerald-50"
              : "border-amber-200 bg-amber-50",
          ].join(" ")}
        >
          <div
            className={[
              "flex h-9 w-9 items-center justify-center rounded-lg text-white",
              incomeCoversBudget ? "bg-emerald-500" : "bg-amber-500",
            ].join(" ")}
          >
            {incomeCoversBudget ? "✓" : "!"}
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">
              Income vs Budget Cap
            </p>
            <p className="text-sm font-medium text-slate-700">
              {capAmount === 0
                ? "Set a budget cap to compare"
                : incomeCoversBudget
                ? `Income covers cap by ${formatCADCompact(totalIncome - capAmount)}`
                : `Short by ${formatCADCompact(capAmount - totalIncome)}`}
            </p>
          </div>
        </div>
      </div>

      <h2 id="budget-health-title" className="sr-only">
        Budget health for {monthLabel}
      </h2>
    </motion.section>
  );
}

interface StatChipProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "indigo" | "purple" | "emerald" | "amber" | "rose";
}

const toneClasses: Record<StatChipProps["tone"], string> = {
  indigo: "from-indigo-50 to-indigo-50/50 text-indigo-700",
  purple: "from-purple-50 to-purple-50/50 text-purple-700",
  emerald: "from-emerald-50 to-emerald-50/50 text-emerald-700",
  amber: "from-amber-50 to-amber-50/50 text-amber-700",
  rose: "from-rose-50 to-rose-50/50 text-rose-700",
};

function StatChip({ icon, label, value, tone }: StatChipProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.1 }}
      className={`flex flex-col gap-1 rounded-xl border p-4 shadow-sm bg-gradient-to-br border-slate-100 ${toneClasses[tone]}`}
    >
      <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider opacity-80">
        {icon}
        {label}
      </div>
      <div className="text-xl font-semibold tabular-nums text-slate-900">
        {value}
      </div>
    </motion.div>
  );
}
