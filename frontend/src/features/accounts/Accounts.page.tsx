import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Scale,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  X,
  Zap,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  RadialBarChart,
  RadialBar,
} from "recharts";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Spinner } from "@/shared/atoms/Spinner/Spinner";
import { useAccounts, useAccountMutations } from "@/features/expenses/hooks/useAccounts";
import { useAccountSummary } from "./hooks/useAccountSummary";
import { useAccountBreakdown } from "./hooks/useAccountBreakdown";
import { AccountCard } from "./components/organisms/AccountCard";
import { AccountForm } from "./components/organisms/AccountForm";
import { apiClient } from "@/lib/api/client";
import { formatCAD } from "@/lib/helpers/currency";
import { getExpenseStats } from "@/features/expenses/api/expenses.api";
import { getIncomeStats } from "@/features/income/api/income.api";
import type { PaymentAccount } from "@/features/expenses/types/account.types";
import type { BreakdownParams, SummaryParams } from "@/features/expenses/api/accounts.api";

// ─── Types ────────────────────────────────────────────────────────────────────

type PeriodMode = "month" | "3months" | "all";

interface ExpenseRow {
  _id: string;
  amount: number;
  date: string;
  notes: string;
  owner: string;
  categoryId?: { name: string; emoji: string; color: string } | null;
  subcategory?: string;
}

interface IncomeRow {
  _id: string;
  amount: number;
  date: string;
  source: string;
  owner: string;
  type: string;
  notes?: string;
}

type UnifiedTx =
  | (ExpenseRow & { _kind: "expense" })
  | (IncomeRow & { _kind: "income" });

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getCurrentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function addMonths(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-CA", {
    month: "short",
    year: "numeric",
  });
}

function formatDayLabel(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}

function buildSummaryParams(mode: PeriodMode, selectedMonth: string): SummaryParams {
  if (mode === "month") return { month: selectedMonth };
  if (mode === "3months") return { months: "3" };
  return {};
}

function buildBreakdownParams(mode: PeriodMode, selectedMonth: string): BreakdownParams {
  if (mode === "month") return { month: selectedMonth };
  if (mode === "3months") return { months: "3" };
  return {};
}

// ─── Period filter bar ────────────────────────────────────────────────────────

function PeriodFilterBar({
  mode,
  selectedMonth,
  onModeChange,
  onMonthChange,
}: {
  mode: PeriodMode;
  selectedMonth: string;
  onModeChange: (m: PeriodMode) => void;
  onMonthChange: (m: string) => void;
}) {
  const isCurrentMonth = selectedMonth >= getCurrentMonth();

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Month navigator */}
      <div className="flex items-center bg-white/80 backdrop-blur border border-slate-200/80 rounded-xl p-1 gap-0.5 shadow-sm">
        <button
          onClick={() => {
            onMonthChange(addMonths(selectedMonth, -1));
            onModeChange("month");
          }}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => onModeChange("month")}
          className={[
            "px-3 py-1 rounded-lg text-sm font-medium transition-all whitespace-nowrap",
            mode === "month"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
          ].join(" ")}
        >
          {formatMonthLabel(selectedMonth)}
        </button>
        <button
          onClick={() => {
            if (!isCurrentMonth) {
              onMonthChange(addMonths(selectedMonth, 1));
              onModeChange("month");
            }
          }}
          disabled={isCurrentMonth}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="Next month"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {(["3months", "all"] as const).map((m) => (
        <button
          key={m}
          onClick={() => onModeChange(m)}
          className={[
            "px-3 py-1.5 rounded-xl text-xs font-medium transition-all border",
            mode === m
              ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
              : "bg-white/80 text-slate-600 border-slate-200/80 hover:bg-slate-50 hover:border-slate-300",
          ].join(" ")}
        >
          {m === "3months" ? "3 Months" : "All Time"}
        </button>
      ))}
    </div>
  );
}

// ─── Spending power banner ────────────────────────────────────────────────────

function SpendingPowerBanner({
  totalIncome,
  totalExpenses,
  isLoading,
  periodLabel,
}: {
  totalIncome: number;
  totalExpenses: number;
  isLoading: boolean;
  periodLabel: string;
}) {
  const available = totalIncome - totalExpenses;
  const spentPct =
    totalIncome > 0 ? Math.min(100, Math.round((totalExpenses / totalIncome) * 100)) : 0;
  const availablePct = 100 - spentPct;

  const gaugeData = [
    { name: "Available", value: availablePct, fill: "#10b981" },
    { name: "Spent", value: spentPct, fill: "#f43f5e" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="mb-6 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-5 text-white shadow-[0_8px_32px_-8px_rgba(79,70,229,0.5)] overflow-hidden relative"
    >
      {/* Background decoration */}
      <div className="absolute right-0 top-0 w-64 h-full opacity-10 pointer-events-none">
        <div className="absolute right-8 top-4 w-40 h-40 rounded-full border-[24px] border-white" />
        <div className="absolute right-0 bottom-0 w-28 h-28 rounded-full border-[16px] border-white" />
      </div>

      <div className="relative flex flex-col sm:flex-row sm:items-center gap-6">
        {/* Left: title + numbers */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Zap className="h-4 w-4 text-indigo-200" />
            <p className="text-xs font-semibold text-indigo-200 uppercase tracking-wider">
              Spending Power · {periodLabel}
            </p>
          </div>
          {isLoading ? (
            <div className="h-9 w-36 bg-white/20 rounded-lg animate-pulse mt-2" />
          ) : (
            <p className="text-3xl font-bold tracking-tight">
              {formatCAD(available)}
            </p>
          )}
          <p className="text-xs text-indigo-200 mt-1">Available balance</p>

          <div className="mt-4 grid grid-cols-2 gap-4 max-w-xs">
            <div>
              <p className="text-[11px] text-indigo-300 uppercase tracking-wide mb-0.5">Income</p>
              {isLoading ? (
                <div className="h-5 w-20 bg-white/20 rounded animate-pulse" />
              ) : (
                <p className="text-sm font-semibold text-emerald-300">{formatCAD(totalIncome)}</p>
              )}
            </div>
            <div>
              <p className="text-[11px] text-indigo-300 uppercase tracking-wide mb-0.5">Spent</p>
              {isLoading ? (
                <div className="h-5 w-20 bg-white/20 rounded animate-pulse" />
              ) : (
                <p className="text-sm font-semibold text-rose-300">{formatCAD(totalExpenses)}</p>
              )}
            </div>
          </div>
        </div>

        {/* Right: radial gauge */}
        <div className="flex flex-col items-center">
          <div className="relative">
            <RadialBarChart
              width={120}
              height={120}
              cx={60}
              cy={60}
              innerRadius={38}
              outerRadius={52}
              data={gaugeData}
              startAngle={90}
              endAngle={-270}
            >
              <RadialBar dataKey="value" cornerRadius={4} background={{ fill: "rgba(255,255,255,0.1)" }} />
            </RadialBarChart>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              {isLoading ? (
                <div className="h-6 w-10 bg-white/20 rounded animate-pulse" />
              ) : (
                <>
                  <span className="text-xl font-bold">{availablePct}%</span>
                  <span className="text-[10px] text-indigo-200">free</span>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span className="flex items-center gap-1 text-[10px] text-indigo-200">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Available
            </span>
            <span className="flex items-center gap-1 text-[10px] text-indigo-200">
              <span className="w-2 h-2 rounded-full bg-rose-400 inline-block" /> Spent
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Bar tooltip ──────────────────────────────────────────────────────────────

function BarTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number; fill: string; name: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/90 backdrop-blur border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-xs">
      <p className="font-semibold text-slate-700 mb-1">
        {label ? formatDayLabel(label) : ""}
      </p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: p.fill }}
          />
          <span className="text-slate-600 capitalize">{p.name}:</span>
          <span className="font-medium text-slate-800">{formatCAD(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="flex flex-col items-center justify-center py-24 text-center"
    >
      <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center mb-6">
        <CreditCard className="h-12 w-12 text-indigo-500" />
      </div>
      <h3 className="text-xl font-semibold text-slate-800 mb-2">
        No payment accounts yet
      </h3>
      <p className="text-slate-500 max-w-sm mb-6">
        Add your bank accounts, credit cards, and wallets to track where your money flows.
      </p>
      <Button onClick={onAdd}>
        <Plus className="h-4 w-4" />
        Create Your First Account
      </Button>
    </motion.div>
  );
}

// ─── Donut chart center label ─────────────────────────────────────────────────

function DonutCenterLabel({
  pct,
  hasIncome,
  hasExpenses,
}: {
  pct: number;
  hasIncome: boolean;
  hasExpenses: boolean;
}) {
  if (!hasIncome && !hasExpenses) {
    return (
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle">
        <tspan x="50%" fontSize={12} fill="#94a3b8">No data</tspan>
      </text>
    );
  }
  if (!hasIncome) {
    return (
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle">
        <tspan x="50%" dy="-0.3em" fontSize={10} fill="#f43f5e" fontWeight={600}>Spend</tspan>
        <tspan x="50%" dy="1.3em" fontSize={10} fill="#94a3b8">only</tspan>
      </text>
    );
  }
  return (
    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle">
      <tspan x="50%" dy="-0.3em" fontSize={22} fontWeight={700} fill="#1e293b">
        {pct}%
      </tspan>
      <tspan x="50%" dy="1.4em" fontSize={10} fill="#94a3b8">
        spent
      </tspan>
    </text>
  );
}

// ─── Detail panel ─────────────────────────────────────────────────────────────

function DetailPanel({
  account,
  mode,
  selectedMonth,
  onClose,
}: {
  account: PaymentAccount;
  mode: PeriodMode;
  selectedMonth: string;
  onClose: () => void;
}) {
  const breakdownParams = buildBreakdownParams(mode, selectedMonth);

  const { data: breakdown, isLoading: breakdownLoading } = useAccountBreakdown(
    account._id,
    breakdownParams
  );

  const txParams =
    mode === "month"
      ? { accountId: account._id, month: selectedMonth }
      : { accountId: account._id };

  const { data: expenses = [], isLoading: expLoading } = useQuery({
    queryKey: ["expenses", "feed", account._id, breakdownParams],
    queryFn: () =>
      apiClient
        .get<{ data: ExpenseRow[] }>("/expenses", { params: txParams })
        .then((r) => r.data.data),
  });

  const { data: incomeItems = [], isLoading: incLoading } = useQuery({
    queryKey: ["income", "feed", account._id, breakdownParams],
    queryFn: () =>
      apiClient
        .get<{ data: IncomeRow[] }>("/income", { params: txParams })
        .then((r) => r.data.data),
  });

  const unifiedFeed = useMemo((): UnifiedTx[] => {
    let exp = expenses.map((e) => ({ ...e, _kind: "expense" as const }));
    let inc = incomeItems.map((i) => ({ ...i, _kind: "income" as const }));

    if (mode === "3months") {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - 3);
      cutoff.setDate(1);
      cutoff.setHours(0, 0, 0, 0);
      exp = exp.filter((e) => new Date(e.date) >= cutoff);
      inc = inc.filter((i) => new Date(i.date) >= cutoff);
    }

    return [...exp, ...inc].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [expenses, incomeItems, mode]);

  const totalExpenses = breakdown?.summary.totalExpenses ?? 0;
  const totalIncome = breakdown?.summary.totalIncome ?? 0;
  const remaining = breakdown?.summary.remaining ?? 0;
  const hasIncome = totalIncome > 0;
  const hasExpenses = totalExpenses > 0;

  const spentPct =
    hasIncome ? Math.min(100, Math.round((totalExpenses / totalIncome) * 100)) : 0;

  // Donut: expenses (red) + unspent income (green) + overflow guard
  const donutData = useMemo(() => {
    if (!hasIncome && !hasExpenses) {
      return [{ name: "Empty", value: 1, color: "#e2e8f0" }];
    }
    if (!hasIncome) {
      return [{ name: "Expenses", value: totalExpenses, color: "#f43f5e" }];
    }
    const unspent = Math.max(0, totalIncome - totalExpenses);
    return [
      { name: "Spent", value: totalExpenses, color: "#f43f5e" },
      { name: "Available", value: unspent > 0 ? unspent : 0.001, color: "#10b981" },
    ];
  }, [totalExpenses, totalIncome, hasIncome, hasExpenses]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ type: "spring", damping: 28, stiffness: 220 }}
      className="mt-6 rounded-2xl bg-white/70 backdrop-blur-xl border border-slate-200/80 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.10)] overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{account.emoji}</span>
          <h2 className="text-base font-semibold text-slate-900">{account.name}</h2>
          <span className="text-sm text-slate-400">·</span>
          <span className="text-sm text-slate-500">
            {mode === "month"
              ? formatMonthLabel(selectedMonth)
              : mode === "3months"
              ? "Last 3 Months"
              : "All Time"}
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        {/* 3-column grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Col 1: Transaction feed */}
          <div className="rounded-2xl bg-slate-50/80 border border-slate-200/60 p-4 flex flex-col">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Recent Activity
            </p>
            {expLoading || incLoading ? (
              <div className="flex justify-center items-center flex-1 py-8">
                <Spinner size="md" />
              </div>
            ) : unifiedFeed.length === 0 ? (
              <p className="text-center text-slate-400 text-sm py-8 flex-1">
                No transactions found.
              </p>
            ) : (
              <div className="overflow-y-auto max-h-64 divide-y divide-slate-100/80 -mx-1 px-1">
                {unifiedFeed.slice(0, 20).map((tx) => {
                  const isExp = tx._kind === "expense";
                  const label = isExp
                    ? ((tx as ExpenseRow).categoryId?.name ?? "Expense")
                    : ((tx as IncomeRow).source || (tx as IncomeRow).type);
                  const emoji = isExp
                    ? ((tx as ExpenseRow).categoryId?.emoji ?? "📦")
                    : "💰";
                  return (
                    <div
                      key={tx._id}
                      className="flex items-center justify-between py-2.5 gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={[
                            "w-7 h-7 rounded-full flex items-center justify-center text-sm flex-shrink-0",
                            isExp ? "bg-rose-100" : "bg-emerald-100",
                          ].join(" ")}
                        >
                          {emoji}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800 truncate">
                            {label}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {new Date(tx.date).toLocaleDateString("en-CA", {
                              month: "short",
                              day: "numeric",
                            })}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold flex-shrink-0 ${
                          isExp ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {isExp ? "-" : "+"}
                        {formatCAD(tx.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Col 2: Donut + balance */}
          <div className="rounded-2xl bg-slate-50/80 border border-slate-200/60 p-5 flex flex-col items-center justify-center gap-4">
            {breakdownLoading ? (
              <Spinner size="lg" />
            ) : (
              <>
                <div className="relative">
                  <PieChart width={160} height={160}>
                    <Pie
                      data={donutData}
                      cx={75}
                      cy={75}
                      innerRadius={50}
                      outerRadius={72}
                      dataKey="value"
                      startAngle={90}
                      endAngle={-270}
                      strokeWidth={0}
                      labelLine={false}
                      label={
                        <DonutCenterLabel
                          pct={spentPct}
                          hasIncome={hasIncome}
                          hasExpenses={hasExpenses}
                        />
                      }
                    >
                      {donutData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </div>

                <div className="w-full space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-500" />
                      Income
                    </span>
                    <span className="font-semibold text-emerald-600">
                      {formatCAD(totalIncome)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <ArrowUpRight className="h-3.5 w-3.5 text-rose-500" />
                      Expenses
                    </span>
                    <span className="font-semibold text-rose-600">
                      {formatCAD(totalExpenses)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <Scale className="h-3.5 w-3.5 text-slate-400" />
                      Balance
                    </span>
                    <span
                      className={`font-bold ${
                        remaining >= 0 ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {formatCAD(remaining)}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Col 3: Category + income breakdown */}
          <div className="rounded-2xl bg-slate-50/80 border border-slate-200/60 p-4 flex flex-col gap-4 overflow-y-auto max-h-72">
            {breakdownLoading ? (
              <div className="flex justify-center items-center flex-1">
                <Spinner size="md" />
              </div>
            ) : (
              <>
                {(breakdown?.categoryBreakdown ?? []).length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                      Top Expenses
                    </p>
                    <div className="space-y-2.5">
                      {breakdown!.categoryBreakdown.map((cat) => {
                        const pct =
                          totalExpenses > 0
                            ? Math.round((cat.amount / totalExpenses) * 100)
                            : 0;
                        return (
                          <div key={cat._id}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                                <span>{cat.emoji}</span>
                                <span className="truncate max-w-[100px]">{cat.name}</span>
                              </span>
                              <span className="text-slate-500 font-medium ml-1 flex-shrink-0">
                                {formatCAD(cat.amount)}
                              </span>
                            </div>
                            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <motion.div
                                className="h-full rounded-full"
                                style={{ backgroundColor: cat.color || "#f43f5e" }}
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.6, ease: "easeOut" }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(breakdown?.incomeBreakdown ?? []).length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                      Income Sources
                    </p>
                    <div className="space-y-2.5">
                      {breakdown!.incomeBreakdown.map((src, i) => {
                        const label = src.source || src.type;
                        const pct =
                          totalIncome > 0
                            ? Math.round((src.amount / totalIncome) * 100)
                            : 0;
                        return (
                          <div key={i}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-slate-700 font-medium truncate max-w-[120px]">
                                {label}
                              </span>
                              <span className="text-slate-500 font-medium ml-1 flex-shrink-0">
                                {formatCAD(src.amount)}
                              </span>
                            </div>
                            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <motion.div
                                className="h-full bg-emerald-400 rounded-full"
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.6, ease: "easeOut", delay: 0.05 * i }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(breakdown?.categoryBreakdown ?? []).length === 0 &&
                  (breakdown?.incomeBreakdown ?? []).length === 0 && (
                    <p className="text-sm text-slate-400 text-center py-4">
                      No data for this period.
                    </p>
                  )}
              </>
            )}
          </div>
        </div>

        {/* Daily bar chart */}
        {(breakdown?.dailyTotals ?? []).length > 0 && (
          <div className="rounded-2xl bg-slate-50/80 border border-slate-200/60 p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">
              Daily Payments
            </p>
            <ResponsiveContainer width="100%" height={150}>
              <BarChart data={breakdown!.dailyTotals} barCategoryGap="30%" barGap={3}>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDayLabel}
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis hide />
                <Tooltip
                  content={<BarTooltip />}
                  cursor={{ fill: "rgba(148,163,184,0.08)" }}
                />
                <Bar dataKey="expenses" name="expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="income" name="income" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
            <div className="flex items-center gap-4 mt-2 justify-center">
              <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className="w-2 h-2 rounded-sm bg-rose-500 inline-block" /> Expenses
              </span>
              <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className="w-2 h-2 rounded-sm bg-emerald-400 inline-block" /> Income
              </span>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Delete confirmation ──────────────────────────────────────────────────────

function DeleteConfirm({
  account,
  onConfirm,
  onCancel,
  isPending,
}: {
  account: PaymentAccount;
  onConfirm: () => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
      onClick={onCancel}
    >
      <div
        className="bg-white rounded-xl shadow-xl p-6 max-w-sm w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-slate-900 mb-2">Delete Account</h3>
        <p className="text-sm text-slate-600 mb-5">
          Are you sure you want to delete{" "}
          <strong>{account.emoji} {account.name}</strong>? Existing transactions will retain
          their account reference.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onCancel} disabled={isPending}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm} loading={isPending}>Delete</Button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Card wrapper ─────────────────────────────────────────────────────────────

function AccountCardWithSummary({
  account,
  summaryParams,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
}: {
  account: PaymentAccount;
  summaryParams: SummaryParams;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { data: summary, isLoading } = useAccountSummary(account._id, summaryParams);

  return (
    <AccountCard
      account={account}
      summary={summary}
      summaryLoading={isLoading}
      isSelected={isSelected}
      onSelect={onSelect}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function AccountsPage() {
  const { data: accounts = [], isLoading, isError } = useAccounts();
  const { deleteMutation } = useAccountMutations();

  // Page-level period state — shared by cards, spending power, and detail panel
  const [mode, setMode] = useState<PeriodMode>("month");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth);

  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [editingAccount, setEditingAccount] = useState<PaymentAccount | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const summaryParams = useMemo(
    () => buildSummaryParams(mode, selectedMonth),
    [mode, selectedMonth]
  );

  const selectedAccount = useMemo(
    () => accounts.find((a) => a._id === selectedAccountId) ?? null,
    [accounts, selectedAccountId]
  );

  const deleteTarget = useMemo(
    () => accounts.find((a) => a._id === deleteConfirmId) ?? null,
    [accounts, deleteConfirmId]
  );

  // Global period range for stats endpoints (no account filter — all transactions)
  const globalStatsRange = useMemo(() => {
    if (mode === "month") return { from: selectedMonth, to: selectedMonth };
    if (mode === "3months") {
      const from = addMonths(selectedMonth, -2);
      return { from, to: selectedMonth };
    }
    return { from: undefined, to: undefined };
  }, [mode, selectedMonth]);

  const { data: globalExpenseStats, isLoading: expStatsLoading } = useQuery({
    queryKey: ["accounts", "global-expenses", globalStatsRange],
    queryFn: () => getExpenseStats(globalStatsRange.from, globalStatsRange.to),
  });

  const { data: globalIncomeStats, isLoading: incStatsLoading } = useQuery({
    queryKey: ["accounts", "global-income", globalStatsRange],
    queryFn: () => getIncomeStats(globalStatsRange.from, globalStatsRange.to),
  });

  const aggregateTotalIncome = globalIncomeStats?.grandTotal ?? 0;
  const aggregateTotalExpenses = globalExpenseStats?.grandTotal ?? 0;
  const isAggregateLoading = expStatsLoading || incStatsLoading;

  const periodLabel =
    mode === "month"
      ? formatMonthLabel(selectedMonth)
      : mode === "3months"
      ? "Last 3 Months"
      : "All Time";

  const handleDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await deleteMutation.mutateAsync(deleteConfirmId);
      toast.success("Account deleted.");
      if (selectedAccountId === deleteConfirmId) setSelectedAccountId(null);
      setDeleteConfirmId(null);
    } catch {
      toast.error("Failed to delete account.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-rose-600">Failed to load accounts. Please try again.</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Payment Accounts"
        subtitle="Track spending and income across all your accounts"
        showMonthPicker={false}
        actions={
          <div className="flex items-center gap-3">
            <PeriodFilterBar
              mode={mode}
              selectedMonth={selectedMonth}
              onModeChange={setMode}
              onMonthChange={setSelectedMonth}
            />
            <Button
              onClick={() => {
                setEditingAccount(null);
                setShowForm(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Account
            </Button>
          </div>
        }
      />

      {accounts.length === 0 ? (
        <EmptyState onAdd={() => setShowForm(true)} />
      ) : (
        <>
          {/* Spending power banner */}
          <SpendingPowerBanner
            totalIncome={aggregateTotalIncome}
            totalExpenses={aggregateTotalExpenses}
            isLoading={isAggregateLoading}
            periodLabel={periodLabel}
          />

          {/* Account cards */}
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.06 } },
            }}
          >
            {accounts.map((account) => (
              <motion.div
                key={account._id}
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { type: "spring", damping: 20, stiffness: 200 },
                  },
                }}
                className="group"
              >
                <AccountCardWithSummary
                  account={account}
                  summaryParams={summaryParams}
                  isSelected={selectedAccountId === account._id}
                  onSelect={() =>
                    setSelectedAccountId((prev) =>
                      prev === account._id ? null : account._id
                    )
                  }
                  onEdit={() => {
                    setEditingAccount(account);
                    setShowForm(true);
                  }}
                  onDelete={() => setDeleteConfirmId(account._id)}
                />
              </motion.div>
            ))}
          </motion.div>

          {/* Detail panel */}
          <AnimatePresence>
            {selectedAccount && (
              <DetailPanel
                key={selectedAccount._id}
                account={selectedAccount}
                mode={mode}
                selectedMonth={selectedMonth}
                onClose={() => setSelectedAccountId(null)}
              />
            )}
          </AnimatePresence>
        </>
      )}

      <AccountForm
        open={showForm}
        onClose={() => {
          setShowForm(false);
          setEditingAccount(null);
        }}
        account={editingAccount}
      />

      <AnimatePresence>
        {deleteTarget && (
          <DeleteConfirm
            account={deleteTarget}
            onConfirm={handleDelete}
            onCancel={() => setDeleteConfirmId(null)}
            isPending={deleteMutation.isPending}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
