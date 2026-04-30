import { useMemo, useState } from "react";
import { useRegisterQuickAdd } from "@/lib/context/QuickAddContext";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { formatCAD } from "@/lib/helpers/currency";
import { filterByPeriod, DEFAULT_PERIOD } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import toast from "react-hot-toast";
import { useExpenses, useExpensesMutation } from "./hooks/useExpenses";
import { useExpenseFilters } from "./hooks/useExpenseFilters";
import { ExpenseFilterBar } from "./components/organisms/ExpenseFilterBar";
import { ExpenseChart } from "./components/organisms/ExpenseChart";
import { ExpenseMonthGroup } from "./components/organisms/ExpenseMonthGroup";
import { ExpenseForm } from "./components/organisms/ExpenseForm";
import { RecurringExpenses } from "./components/organisms/RecurringExpenses";
import type { Expense } from "./types/expense.types";

export function ExpensesPage() {
  const { filters } = useExpenseFilters();
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);

  // Fetch all expenses — no month filter; period filter applied client-side
  const { data: allExpenses = [], isLoading, isError, error } = useExpenses(
    undefined,
    filters.owner,
    filters.categoryId
  );

  const filteredExpenses = useMemo(
    () => filterByPeriod(allExpenses, (e) => e.month, period),
    [allExpenses, period]
  );

  const { deleteMutation } = useExpensesMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(undefined);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Derive unique notes for autocomplete (from all unfiltered expenses)
  const noteSuggestions = useMemo(() => {
    const notes = allExpenses
      .map((e) => e.notes)
      .filter((n): n is string => typeof n === "string" && n.trim().length > 0);
    return [...new Set(notes)].sort();
  }, [allExpenses]);

  // Recurring templates (isRecurring: true) — shown regardless of period filter
  const recurringExpenses = useMemo(
    () => allExpenses.filter((e) => e.isRecurring),
    [allExpenses]
  );

  const stats = useMemo(() => {
    if (!filteredExpenses.length) return { total: 0, avgMonthly: 0, months: 0 };
    const total = filteredExpenses.reduce((s, e) => s + e.amount, 0);
    const months = new Set(filteredExpenses.map((e) => e.month)).size;
    return { total, avgMonthly: months > 0 ? total / months : 0, months };
  }, [filteredExpenses]);

  const handleEdit = (expense: Expense) => { setEditingExpense(expense); setPrefilledDate(undefined); setIsFormOpen(true); };
  const handleAddNew = () => { setEditingExpense(null); setPrefilledDate(undefined); setIsFormOpen(true); };
  useRegisterQuickAdd(handleAddNew);
  const handleAddForDate = (date: string) => { setEditingExpense(null); setPrefilledDate(date); setIsFormOpen(true); };
  const handleCloseForm = () => { setIsFormOpen(false); setEditingExpense(null); setPrefilledDate(undefined); };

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
        actions={<Button onClick={handleAddNew} size="sm">+ Add Expense</Button>}
      />

      {/* Data filters (owner, category, search) */}
      <ExpenseFilterBar />

      {isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-6 py-8 text-center">
          <p className="text-3xl mb-3">⚠️</p>
          <p className="text-lg font-semibold text-red-700 mb-1">Failed to load expenses</p>
          <p className="text-sm text-red-500">
            {error instanceof Error ? error.message : "An unexpected error occurred. Please try again later."}
          </p>
        </div>
      ) : isLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
        </div>
      ) : allExpenses.length === 0 ? (
        <EmptyState title="No expenses found" description="Try adjusting your filters or add a new expense." icon="💸" />
      ) : (
        <>
          {/* Summary stats — reflect period filter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Total Spent</p>
              <p className="text-2xl font-bold text-slate-800">{formatCAD(stats.total)}</p>
              <p className="text-xs text-slate-400 mt-1">across {stats.months} month{stats.months !== 1 ? "s" : ""}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Avg / Month</p>
              <p className="text-2xl font-bold text-slate-800">{formatCAD(stats.avgMonthly)}</p>
              <p className="text-xs text-slate-400 mt-1">monthly average</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Entries</p>
              <p className="text-2xl font-bold text-slate-800">{filteredExpenses.length}</p>
              <p className="text-xs text-slate-400 mt-1">total records</p>
            </div>
          </div>

          {/* Recurring templates */}
          {recurringExpenses.length > 0 && (
            <RecurringExpenses
              recurringExpenses={recurringExpenses}
              allExpenses={allExpenses}
              onEdit={handleEdit}
            />
          )}

          {/* Chart with built-in period selector */}
          <ExpenseChart
            expenses={filteredExpenses}
            allExpenses={allExpenses}
            period={period}
            onPeriodChange={setPeriod}
          />

          {/* Month-grouped list */}
          <ExpenseMonthGroup
            expenses={filteredExpenses}
            searchText={filters.searchText}
            onEdit={handleEdit}
            onDelete={(id) => setDeletingId(id)}
            onAddForDate={handleAddForDate}
          />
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
