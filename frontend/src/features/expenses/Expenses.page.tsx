import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useRegisterQuickAdd } from "@/lib/context/QuickAddContext";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { MonthNavigator } from "@/shared/molecules/MonthNavigator/MonthNavigator";
import { formatCAD } from "@/lib/helpers/currency";
import { currentMonthKey } from "@/lib/helpers/dates";
import { getPeriodRange, periodLabel, DEFAULT_PERIOD } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import toast from "react-hot-toast";
import {
  useExpenses,
  useExpenseStats,
  useExpensesMutation,
  useRecurringExpenses,
  useCarryForward,
} from "./hooks/useExpenses";
import { useExpenseFilters } from "./hooks/useExpenseFilters";
import {
  useIncome,
  useIncomeStats,
  useIncomeMutation,
} from "@/features/income/hooks/useIncome";
import { TransactionFilterBar } from "./components/organisms/TransactionFilterBar";
import { TransactionsChart } from "./components/organisms/TransactionsChart";
import {
  TransactionMonthGroup,
  type TransactionView,
} from "./components/organisms/TransactionMonthGroup";
import { TransactionViewToggle } from "./components/organisms/TransactionViewToggle";
import { TransactionFeed } from "./components/organisms/TransactionFeed";
import {
  TransactionForm,
  type TransactionKind,
} from "./components/organisms/TransactionForm";
import { RecurringExpenses } from "./components/organisms/RecurringExpenses";
import { SpendingRuleCard } from "./components/organisms/SpendingRuleCard";
import type { Expense } from "./types/expense.types";
import type { Income } from "@/features/income/types/income.types";
import type { Owner, IncomeType } from "@/lib/constants/enums";

export function ExpensesPage() {
  const { filters, setCategoryFilter } = useExpenseFilters();
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey());
  const [view, setView] = useState<TransactionView>("all");
  const [chartTab, setChartTab] = useState<"expense" | "income">("expense");

  // Local income filters (page-scoped — not in Redux to keep slice surface stable)
  const [incomeOwner, setIncomeOwner] = useState<Owner | "all">("all");
  const [incomeType, setIncomeType] = useState<IncomeType | "all">("all");

  const range = useMemo(() => getPeriodRange(period), [period]);

  // Expense queries
  const { data: monthExpenses = [], isLoading: expListLoading } = useExpenses(
    selectedMonth,
    filters.owner,
    filters.categoryId,
    filters.accountId,
  );
  const { data: expStatsData, isLoading: expStatsLoading } = useExpenseStats(
    range?.from,
    range?.to,
    filters.owner,
  );

  // Income queries — same selected month, page-scoped filters
  const { data: monthIncome = [], isLoading: incListLoading } = useIncome(
    selectedMonth,
    incomeOwner,
    incomeType,
  );
  const { data: incStatsData, isLoading: incStatsLoading } = useIncomeStats(
    range?.from,
    range?.to,
    incomeOwner,
    incomeType,
  );

  // Recurring (expense-only)
  const { data: recurringExpenses = [] } = useRecurringExpenses();

  const initialLoading =
    (expStatsLoading && !expStatsData) || (incStatsLoading && !incStatsData);
  const listLoading = expListLoading || incListLoading;

  const { deleteMutation: expenseDelete } = useExpensesMutation();
  const { deleteMutation: incomeDelete } = useIncomeMutation();

  // Form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [formInitialKind, setFormInitialKind] =
    useState<TransactionKind>("expense");
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(
    undefined,
  );

  // Delete state — discriminated by kind
  const [deleting, setDeleting] = useState<{
    kind: "expense" | "income";
    id: string;
  } | null>(null);

  // ─── Metric cards ──────────────────────────────────────────────────────────
  const expenseMonthTotal = useMemo(
    () =>
      monthExpenses
        .filter((e) => !e.categoryId.excludeFromTotals)
        .reduce((sum, e) => sum + e.amount, 0),
    [monthExpenses],
  );
  const incomeMonthTotal = useMemo(
    () => monthIncome.reduce((s, i) => s + i.amount, 0),
    [monthIncome],
  );

  // Period totals: earned vs spent. "Total Spent" leaves out family-support categories, so they're
  // subtracted separately; saved = income − regular − family support, the same as Carry Forward.
  const periodEarned = incStatsData?.grandTotal ?? 0;
  const periodSpent = expStatsData?.grandTotal ?? 0;
  const periodSupport = expStatsData?.familySupportTotal ?? 0;
  const periodSaved = periodEarned - periodSpent - periodSupport;
  const savingsRate = periodEarned > 0 ? periodSaved / periodEarned : null;
  const periodName = periodLabel(period);
  const reduceMotion = useReducedMotion();
  const totalsFiltered =
    filters.owner !== "all" || incomeOwner !== "all" || incomeType !== "all";

  // Cumulative carry forward — sum of (income − regularExpenses − familySupport) across all months ≤ selectedMonth
  const { data: carryForwardData } = useCarryForward(selectedMonth);
  const carryForward = carryForwardData?.carryForward ?? 0;
  const carrySurplus = carryForward >= 0;

  const noteSuggestions = useMemo(() => {
    const notes = monthExpenses
      .map((e) => e.notes)
      .filter((n): n is string => typeof n === "string" && n.trim().length > 0);
    return [...new Set(notes)].sort();
  }, [monthExpenses]);

  // ─── Handlers ──────────────────────────────────────────────────────────────
  const handleEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setEditingIncome(null);
    setPrefilledDate(undefined);
    setIsFormOpen(true);
  };
  const handleEditIncome = (income: Income) => {
    setEditingIncome(income);
    setEditingExpense(null);
    setPrefilledDate(undefined);
    setIsFormOpen(true);
  };
  const handleAddNew = () => {
    setEditingExpense(null);
    setEditingIncome(null);
    setPrefilledDate(undefined);
    // Default the form kind based on view
    setFormInitialKind(view === "income" ? "income" : "expense");
    setIsFormOpen(true);
  };
  useRegisterQuickAdd(handleAddNew);

  const handleAddForDate = (date: string) => {
    setEditingExpense(null);
    setEditingIncome(null);
    setPrefilledDate(date);
    setFormInitialKind(view === "income" ? "income" : "expense");
    setIsFormOpen(true);
  };
  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingExpense(null);
    setEditingIncome(null);
    setPrefilledDate(undefined);
  };

  const handleDeleteConfirm = async () => {
    if (!deleting) return;
    try {
      if (deleting.kind === "expense") {
        await expenseDelete.mutateAsync(deleting.id);
        toast.success("Expense deleted.");
      } else {
        await incomeDelete.mutateAsync(deleting.id);
        toast.success("Income entry deleted.");
      }
    } catch {
      toast.error("Failed to delete.");
    } finally {
      setDeleting(null);
    }
  };

  const isEmpty = monthExpenses.length === 0 && monthIncome.length === 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Transactions"
        subtitle="Track your income and expenses"
        showMonthPicker={false}
        actions={
          <Button onClick={handleAddNew} size="sm">
            + Add
          </Button>
        }
      />

      {initialLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      ) : (
        <>
          {/* ── Metric cards: this month (row 1), selected period (row 2) ──── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* This Month — expense hero */}
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 px-5 py-4 text-white shadow-lg shadow-rose-200/60">
              <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-white/10" />
              <div className="absolute -bottom-6 -right-6 h-32 w-32 rounded-full bg-white/10" />
              <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-100 mb-1">
                This Month
              </p>
              <p className="text-2xl font-bold leading-none tabular-nums">
                {expListLoading ? "—" : formatCAD(expenseMonthTotal)}
              </p>
              <p className="text-[11px] text-rose-200 mt-1.5">
                {expListLoading
                  ? "loading…"
                  : `${monthExpenses.length} expense${monthExpenses.length !== 1 ? "s" : ""}`}
              </p>
            </div>

            {/* Income This Month — emerald hero */}
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 px-5 py-4 text-white shadow-lg shadow-emerald-200/60">
              <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-white/10" />
              <div className="absolute -bottom-6 -right-6 h-32 w-32 rounded-full bg-white/10" />
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-100 mb-1">
                Income This Month
              </p>
              <p className="text-2xl font-bold leading-none tabular-nums">
                {incListLoading ? "—" : formatCAD(incomeMonthTotal)}
              </p>
              <p className="text-[11px] text-emerald-100/80 mt-1.5">
                {incListLoading
                  ? "loading…"
                  : `${monthIncome.length} entr${monthIncome.length !== 1 ? "ies" : "y"}`}
              </p>
            </div>

            {/* Carry Forward — dynamic */}
            <motion.div
              key={carrySurplus ? "surplus" : "deficit"}
              initial={{ scale: 0.97, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              className={[
                "relative overflow-hidden rounded-xl px-5 py-4 text-white shadow-lg",
                carrySurplus
                  ? "bg-gradient-to-br from-emerald-400 to-teal-600 shadow-emerald-200/60"
                  : "bg-gradient-to-br from-amber-400 to-orange-600 shadow-amber-200/60",
              ].join(" ")}
            >
              <div className="absolute -right-4 -top-4 h-20 w-20 rounded-full bg-white/10" />
              <p className="text-[11px] font-semibold uppercase tracking-wide text-white/90 mb-1">
                Carry Forward
              </p>
              <p className="text-2xl font-bold leading-none tabular-nums">
                {formatCAD(Math.abs(carryForward))}
              </p>
              <p className="text-[11px] text-white/80 mt-1.5">
                {carrySurplus ? "↑ surplus" : "↓ deficit"}
                <span className="text-white/60">
                  {" · cumulative all months"}
                </span>
              </p>
            </motion.div>

            {/* Family Support */}
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wide mb-1">
                Family Support
              </p>
              <p className="text-xl font-bold text-slate-800 tabular-nums">
                {formatCAD(expStatsData?.familySupportAvg ?? 0)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">avg / month</p>
            </div>

            {/* Total Earned (period) */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-5 py-4">
              <p className="text-[11px] text-emerald-700 font-medium uppercase tracking-wide mb-1">
                Total Earned
              </p>
              <p className="text-xl font-bold text-emerald-700 tabular-nums">
                {formatCAD(periodEarned)}
              </p>
              <p className="text-[11px] text-emerald-600/80 mt-1">
                {periodName}
                {totalsFiltered && " · filtered"}
              </p>
            </div>

            {/* Total Spent (period) */}
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-5 py-4">
              <p className="text-[11px] text-rose-700 font-medium uppercase tracking-wide mb-1">
                Total Spent
              </p>
              <p className="text-xl font-bold text-rose-700 tabular-nums">
                {formatCAD(periodSpent)}
              </p>
              <p className="text-[11px] text-rose-600/80 mt-1">
                {periodName} · {expStatsData?.monthlyTotals.length ?? 0} mo
                {periodSupport > 0 && ` · + ${formatCAD(periodSupport)} family support`}
              </p>
            </div>

            {/* Saved (period): earned − spent − family support */}
            <div
              className={[
                "rounded-xl border px-5 py-4",
                periodSaved >= 0
                  ? "border-teal-200 bg-teal-50/60"
                  : "border-amber-200 bg-amber-50/60",
              ].join(" ")}
            >
              <p
                className={[
                  "text-[11px] font-medium uppercase tracking-wide mb-1",
                  periodSaved >= 0 ? "text-teal-700" : "text-amber-700",
                ].join(" ")}
              >
                {periodSaved >= 0 ? "Saved" : "Overspent"}
              </p>
              <p
                className={[
                  "text-xl font-bold tabular-nums",
                  periodSaved >= 0 ? "text-teal-700" : "text-amber-700",
                ].join(" ")}
              >
                {formatCAD(Math.abs(periodSaved))}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {savingsRate === null
                  ? "no income in this period"
                  : `${Math.round(savingsRate * 100)}% of income`}
              </p>
              {periodEarned > 0 && (
                <div
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-teal-100"
                  role="img"
                  aria-label={`Spent ${Math.round(Math.min((periodSpent + periodSupport) / periodEarned, 1) * 100)}% of income`}
                >
                  <motion.div
                    className="h-full w-full origin-left rounded-full bg-rose-400"
                    initial={reduceMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: Math.min((periodSpent + periodSupport) / periodEarned, 1) }}
                    transition={{ type: "spring", stiffness: 120, damping: 20 }}
                  />
                </div>
              )}
            </div>

            {/* Avg / Month */}
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wide mb-1">
                Avg / Month
              </p>
              <p className="text-xl font-bold text-slate-800 tabular-nums">
                {formatCAD(expStatsData?.avgMonthly ?? 0)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">spent, monthly avg</p>
            </div>
          </div>

          {/* ── Chart with tab toggle ──────────────────────────────────────── */}
          <TransactionsChart
            tab={chartTab}
            onTabChange={setChartTab}
            expenseStats={expStatsData}
            incomeStats={incStatsData}
            monthExpenses={monthExpenses}
            period={period}
            onPeriodChange={setPeriod}
            activeCategoryId={filters.categoryId}
            onCategoryClick={setCategoryFilter}
          />

          {/* ── 50/30/20 spending rule breakdown ───────────────────────────── */}
          <SpendingRuleCard
            expenses={monthExpenses}
            income={incomeMonthTotal}
            month={selectedMonth}
          />

          {/* ── Recurring (expense-only, unchanged) ────────────────────────── */}
          <RecurringExpenses
            recurringExpenses={recurringExpenses}
            allExpenses={monthExpenses}
            onEdit={handleEditExpense}
          />

          {/* ── View toggle + filter bar ───────────────────────────────────── */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <TransactionViewToggle
                view={view}
                onChange={setView}
                counts={{
                  all: monthExpenses.length + monthIncome.length,
                  income: monthIncome.length,
                  expense: monthExpenses.length,
                  journal: monthExpenses.length + monthIncome.length,
                }}
              />
              <MonthNavigator
                selectedMonth={selectedMonth}
                earliestMonth={expStatsData?.earliestMonth ?? null}
                onChange={setSelectedMonth}
              />
            </div>

            <TransactionFilterBar
              view={view}
              incomeOwner={incomeOwner}
              onIncomeOwnerChange={setIncomeOwner}
              incomeType={incomeType}
              onIncomeTypeChange={setIncomeType}
            />

            {listLoading ? (
              <Skeleton className="h-24 w-full rounded-xl" />
            ) : isEmpty ? (
              <EmptyState
                title="No transactions this month"
                description="Add an entry or navigate to another month."
                icon="🧾"
              />
            ) : view === "journal" ? (
              <TransactionFeed
                expenses={monthExpenses}
                income={monthIncome}
                searchText={filters.searchText}
                onEditExpense={handleEditExpense}
                onDeleteExpense={(id) => setDeleting({ kind: "expense", id })}
                onEditIncome={handleEditIncome}
                onDeleteIncome={(id) => setDeleting({ kind: "income", id })}
                onAddForDate={handleAddForDate}
              />
            ) : (
              <TransactionMonthGroup
                expenses={monthExpenses}
                income={monthIncome}
                view={view}
                searchText={filters.searchText}
                onEditExpense={handleEditExpense}
                onDeleteExpense={(id) => setDeleting({ kind: "expense", id })}
                onEditIncome={handleEditIncome}
                onDeleteIncome={(id) => setDeleting({ kind: "income", id })}
                onAddForDate={handleAddForDate}
              />
            )}
          </div>
        </>
      )}

      <TransactionForm
        open={isFormOpen}
        onClose={handleCloseForm}
        expense={editingExpense}
        income={editingIncome}
        initialKind={formInitialKind}
        initialDate={prefilledDate}
        noteSuggestions={noteSuggestions}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting?.kind === "income" ? "Delete Income" : "Delete Expense"}
        message={
          deleting?.kind === "income"
            ? "Are you sure you want to delete this income entry? This action cannot be undone."
            : "Are you sure you want to delete this expense? This action cannot be undone."
        }
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleting(null)}
        loading={expenseDelete.isPending || incomeDelete.isPending}
      />
    </div>
  );
}
