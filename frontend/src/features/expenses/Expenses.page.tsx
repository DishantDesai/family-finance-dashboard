import { useMemo, useState } from "react";
import { useRegisterQuickAdd } from "@/lib/context/QuickAddContext";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { MonthNavigator } from "@/shared/molecules/MonthNavigator/MonthNavigator";
import { formatCAD } from "@/lib/helpers/currency";
import { currentMonthKey } from "@/lib/helpers/dates";
import { getPeriodRange, DEFAULT_PERIOD } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import toast from "react-hot-toast";
import {
  useExpenses,
  useExpenseStats,
  useExpensesMutation,
  useRecurringExpenses,
} from "./hooks/useExpenses";
import { useExpenseFilters } from "./hooks/useExpenseFilters";
import { ExpenseFilterBar } from "./components/organisms/ExpenseFilterBar";
import { ExpenseChart } from "./components/organisms/ExpenseChart";
import { ExpenseMonthGroup } from "./components/organisms/ExpenseMonthGroup";
import { ExpenseForm } from "./components/organisms/ExpenseForm";
import { RecurringExpenses } from "./components/organisms/RecurringExpenses";
import type { Expense } from "./types/expense.types";

export function ExpensesPage() {
  const { filters, setCategoryFilter } = useExpenseFilters();
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey());

  const range = useMemo(() => getPeriodRange(period), [period]);

  // Query 1: selected month's expenses for the list + donut
  const { data: monthExpenses = [], isLoading: listLoading } = useExpenses(
    selectedMonth,
    filters.owner,
    filters.categoryId,
  );

  // Query 2: stats + chart data for the selected period
  const { data: statsData, isLoading: statsLoading } = useExpenseStats(
    range?.from,
    range?.to,
    filters.owner,
  );

  // Query 3: recurring expense templates
  const { data: recurringExpenses = [] } = useRecurringExpenses();

  const initialLoading = statsLoading && !statsData;

  const { deleteMutation } = useExpensesMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(
    undefined,
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const monthTotal = useMemo(
    () =>
      monthExpenses
        .filter((e) => !e.categoryId.excludeFromTotals)
        .reduce((sum, e) => sum + e.amount, 0),
    [monthExpenses],
  );

  const noteSuggestions = useMemo(() => {
    const notes = monthExpenses
      .map((e) => e.notes)
      .filter((n): n is string => typeof n === "string" && n.trim().length > 0);
    return [...new Set(notes)].sort();
  }, [monthExpenses]);

  const handleEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setPrefilledDate(undefined);
    setIsFormOpen(true);
  };
  const handleAddNew = () => {
    setEditingExpense(null);
    setPrefilledDate(undefined);
    setIsFormOpen(true);
  };
  useRegisterQuickAdd(handleAddNew);
  const handleAddForDate = (date: string) => {
    setEditingExpense(null);
    setPrefilledDate(date);
    setIsFormOpen(true);
  };
  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingExpense(null);
    setPrefilledDate(undefined);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingId) return;
    try {
      await deleteMutation.mutateAsync(deletingId);
      toast.success("Expense deleted.");
    } catch {
      toast.error("Failed to delete expense.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Expenses"
        subtitle="Track and manage your family expenses"
        showMonthPicker={false}
        actions={
          <Button onClick={handleAddNew} size="sm">
            + Add Expense
          </Button>
        }
      />

      <ExpenseFilterBar />

      {initialLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      ) : (
        <>
          {/* Summary stat cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            {/* Current month — primary hero card */}
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 px-5 py-4 text-white shadow-lg shadow-rose-200">
              <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-white/10" />
              <div className="absolute -bottom-6 -right-6 h-32 w-32 rounded-full bg-white/10" />
              <p className="text-xs font-semibold uppercase tracking-wide text-rose-100 mb-1">
                This Month
              </p>
              <p className="text-3xl font-bold leading-none">
                {listLoading ? "—" : formatCAD(monthTotal)}
              </p>
              <p className="text-xs text-rose-200 mt-1.5">
                {listLoading
                  ? "loading…"
                  : `${monthExpenses.length} transaction${monthExpenses.length !== 1 ? "s" : ""}`}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">
                Total Spent
              </p>
              <p className="text-2xl font-bold text-slate-800">
                {formatCAD(statsData?.grandTotal ?? 0)}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                across {statsData?.monthlyTotals.length ?? 0} month
                {(statsData?.monthlyTotals.length ?? 0) !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">
                Avg / Month
              </p>
              <p className="text-2xl font-bold text-slate-800">
                {formatCAD(statsData?.avgMonthly ?? 0)}
              </p>
              <p className="text-xs text-slate-400 mt-1">monthly average</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">
                Family Support
              </p>
              <p className="text-2xl font-bold text-slate-800">
                {formatCAD(statsData?.familySupportAvg ?? 0)}
              </p>
              <p className="text-xs text-slate-400 mt-1">avg / month</p>
            </div>
          </div>

          {/* Chart with built-in period selector */}
          {statsData && (
            <ExpenseChart
              stats={statsData}
              monthExpenses={monthExpenses}
              period={period}
              onPeriodChange={setPeriod}
              activeCategoryId={filters.categoryId}
              onCategoryClick={setCategoryFilter}
            />
          )}

          {/* Recurring expense templates */}
          <RecurringExpenses
            recurringExpenses={recurringExpenses}
            allExpenses={monthExpenses}
            onEdit={handleEdit}
          />

          {/* Month-by-month list with MonthNavigator */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">
                Transactions
              </p>
              <MonthNavigator
                selectedMonth={selectedMonth}
                earliestMonth={statsData?.earliestMonth ?? null}
                onChange={setSelectedMonth}
              />
            </div>
            {listLoading ? (
              <Skeleton className="h-24 w-full rounded-xl" />
            ) : monthExpenses.length === 0 ? (
              <EmptyState
                title="No expenses this month"
                description="Add expense entries or navigate to another month."
                icon="💸"
              />
            ) : (
              <ExpenseMonthGroup
                expenses={monthExpenses}
                searchText={filters.searchText}
                onEdit={handleEdit}
                onDelete={(id) => setDeletingId(id)}
                onAddForDate={handleAddForDate}
              />
            )}
          </div>
        </>
      )}

      <ExpenseForm
        open={isFormOpen}
        onClose={handleCloseForm}
        expense={editingExpense}
        initialDate={prefilledDate}
        noteSuggestions={noteSuggestions}
      />

      <ConfirmDialog
        open={Boolean(deletingId)}
        title="Delete Expense"
        message="Are you sure you want to delete this expense? This action cannot be undone."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingId(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
