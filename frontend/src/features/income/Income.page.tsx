import { useMemo, useState } from "react";
import { useAppSelector, useAppDispatch } from "@/store";
import { setOwnerFilter, setTypeFilter } from "@/store/slices/incomeSlice";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Select } from "@/shared/atoms/Select/Select";
import { OwnerToggle } from "@/shared/molecules/OwnerToggle/OwnerToggle";
import { MonthNavigator } from "@/shared/molecules/MonthNavigator/MonthNavigator";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { formatCAD } from "@/lib/helpers/currency";
import { currentMonthKey, formatDate } from "@/lib/helpers/dates";
import { getPeriodRange, DEFAULT_PERIOD } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import { useRegisterQuickAdd } from "@/lib/context/QuickAddContext";
import toast from "react-hot-toast";
import { useIncome, useIncomeStats, useIncomeMutation } from "./hooks/useIncome";
import { IncomeChart } from "./components/organisms/IncomeChart";
import { IncomeMonthGroup } from "./components/organisms/IncomeMonthGroup";
import { IncomeForm } from "./components/organisms/IncomeForm";
import type { Income } from "./types/income.types";
import type { Owner, IncomeType } from "@/lib/constants/enums";
import { accountIdOf } from "@/features/expenses/types/account.types";

const TYPE_OPTIONS = [
  { value: "all", label: "All Types" },
  { value: "salary", label: "Salary" },
  { value: "bonus", label: "Bonus" },
  { value: "dividend", label: "Dividend" },
  { value: "other", label: "Other" },
];

export function IncomePage() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((s) => s.income.filters);
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey());

  const range = useMemo(() => getPeriodRange(period), [period]);

  // Query 1: current month's items for the list
  const { data: monthIncome = [], isLoading: listLoading } = useIncome(
    selectedMonth,
    filters.owner as Owner | "all",
    filters.type as IncomeType | "all"
  );

  // Query 2: stats + chart data for the selected period
  const { data: statsData, isLoading: statsLoading } = useIncomeStats(
    range?.from,
    range?.to,
    filters.owner as Owner | "all",
    filters.type as IncomeType | "all"
  );

  // Only show the full-page skeleton on the very first load (no data at all yet).
  // Month navigation (listLoading) and period changes (statsLoading with placeholderData)
  // must not collapse the chart/cards — those sections manage their own state.
  const initialLoading = statsLoading && !statsData;

  const { deleteMutation, createMutation } = useIncomeMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleEdit = (income: Income) => { setEditingIncome(income); setIsFormOpen(true); };
  const handleAddNew = () => { setEditingIncome(null); setIsFormOpen(true); };
  useRegisterQuickAdd(handleAddNew);
  const handleCloseForm = () => { setIsFormOpen(false); setEditingIncome(null); };

  const handleCopy = async (income: Income, newDate: string) => {
    const month = newDate.slice(0, 7);
    try {
      await createMutation.mutateAsync({
        amount: income.amount,
        owner: income.owner,
        type: income.type,
        source: income.source,
        date: newDate,
        month,
        notes: income.notes,
        goalAllocation: income.goalAllocation,
        accountId: accountIdOf(income.accountId),
      });
      toast.success(`Income copied to ${formatDate(newDate)}`);
    } catch {
      toast.error("Failed to copy income.");
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingId) return;
    try {
      await deleteMutation.mutateAsync(deletingId);
      toast.success("Income entry deleted.");
    } catch {
      toast.error("Failed to delete income.");
    } finally {
      setDeletingId(null);
    }
  };

  const yoyDisplay = useMemo(() => {
    if (statsData?.yoyChange == null) return null;
    const pct = statsData.yoyChange;
    const sign = pct >= 0 ? "+" : "";
    return { label: `${sign}${pct.toFixed(1)}%`, positive: pct >= 0 };
  }, [statsData?.yoyChange]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Income"
        subtitle="Track all your income sources"
        showMonthPicker={false}
        actions={<Button onClick={handleAddNew} size="sm">+ Add Income</Button>}
      />

      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <OwnerToggle
          value={filters.owner}
          onChange={(owner) => dispatch(setOwnerFilter(owner as Owner | "all"))}
        />
        <Select
          options={TYPE_OPTIONS}
          value={filters.type}
          onChange={(e) => dispatch(setTypeFilter(e.target.value as IncomeType | "all"))}
          className="min-w-[160px]"
        />
      </div>

      {initialLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      ) : (
        <>
          {/* Summary stat cards — driven by statsData (period filter) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Total Income</p>
              <p className="text-2xl font-bold text-slate-800">{formatCAD(statsData?.grandTotal ?? 0)}</p>
              <p className="text-xs text-slate-400 mt-1">across {statsData?.monthlyTotals.length ?? 0} month{(statsData?.monthlyTotals.length ?? 0) !== 1 ? "s" : ""}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Avg / Month</p>
              <p className="text-2xl font-bold text-slate-800">{formatCAD(statsData?.avgMonthly ?? 0)}</p>
              <p className="text-xs text-slate-400 mt-1">monthly average</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">YoY Change</p>
              {yoyDisplay ? (
                <>
                  <p className={`text-2xl font-bold ${yoyDisplay.positive ? "text-emerald-600" : "text-rose-500"}`}>
                    {yoyDisplay.label}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">vs same period last year</p>
                </>
              ) : (
                <>
                  <p className="text-2xl font-bold text-slate-400">—</p>
                  <p className="text-xs text-slate-400 mt-1">no prior year data</p>
                </>
              )}
            </div>
          </div>

          {/* Chart — always rendered while statsData exists; placeholderData keeps it alive during refetches */}
          {statsData && (
            <IncomeChart
              stats={statsData}
              period={period}
              onPeriodChange={setPeriod}
            />
          )}

          {/* Month-by-month list with MonthNavigator */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">Transactions</p>
              <MonthNavigator
                selectedMonth={selectedMonth}
                earliestMonth={statsData?.earliestMonth ?? null}
                onChange={setSelectedMonth}
              />
            </div>
            {listLoading ? (
              <Skeleton className="h-24 w-full rounded-xl" />
            ) : monthIncome.length === 0 ? (
              <EmptyState title="No income this month" description="Add income entries or navigate to another month." icon="💰" />
            ) : (
              <IncomeMonthGroup
                income={monthIncome}
                allIncome={monthIncome}
                onEdit={handleEdit}
                onDelete={(id) => setDeletingId(id)}
                onCopy={handleCopy}
              />
            )}
          </div>
        </>
      )}

      <IncomeForm open={isFormOpen} onClose={handleCloseForm} income={editingIncome} />

      <ConfirmDialog
        open={Boolean(deletingId)}
        title="Delete Income"
        message="Are you sure you want to delete this income entry? This action cannot be undone."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingId(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
