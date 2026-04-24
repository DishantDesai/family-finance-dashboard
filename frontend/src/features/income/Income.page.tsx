import { useMemo, useState } from "react";
import { useAppSelector, useAppDispatch } from "@/store";
import { setOwnerFilter, setTypeFilter } from "@/store/slices/incomeSlice";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Select } from "@/shared/atoms/Select/Select";
import { OwnerToggle } from "@/shared/molecules/OwnerToggle/OwnerToggle";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { formatCAD } from "@/lib/helpers/currency";
import { filterByPeriod, DEFAULT_PERIOD } from "@/lib/helpers/periods";
import type { Period } from "@/lib/helpers/periods";
import toast from "react-hot-toast";
import { useIncome, useIncomeMutation } from "./hooks/useIncome";
import { IncomeChart } from "./components/organisms/IncomeChart";
import { IncomeMonthGroup } from "./components/organisms/IncomeMonthGroup";
import { IncomeForm } from "./components/organisms/IncomeForm";
import type { Income } from "./types/income.types";
import type { Owner, IncomeType } from "@/lib/constants/enums";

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

  const { data: incomeList = [], isLoading } = useIncome(
    undefined,
    filters.owner as Owner | "all",
    filters.type as IncomeType | "all"
  );

  const filteredIncome = useMemo(
    () => filterByPeriod(incomeList, (i) => i.month, period),
    [incomeList, period]
  );

  const { deleteMutation } = useIncomeMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    if (!filteredIncome.length) return { total: 0, avgMonthly: 0, months: 0 };
    const total = filteredIncome.reduce((s, i) => s + i.amount, 0);
    const months = new Set(filteredIncome.map((i) => i.month)).size;
    return { total, avgMonthly: months > 0 ? total / months : 0, months };
  }, [filteredIncome]);

  const handleEdit = (income: Income) => { setEditingIncome(income); setIsFormOpen(true); };
  const handleAddNew = () => { setEditingIncome(null); setIsFormOpen(true); };
  const handleCloseForm = () => { setIsFormOpen(false); setEditingIncome(null); };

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

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Income"
        subtitle="Track all income sources for your family"
        showMonthPicker={false}
        actions={<Button onClick={handleAddNew} size="sm">+ Add Income</Button>}
      />

      {/* Data filters */}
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

      {isLoading ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
        </div>
      ) : incomeList.length === 0 ? (
        <EmptyState title="No income recorded" description="Add your income entries to track your earnings." icon="💰" />
      ) : (
        <>
          {/* Summary stats — reflect period filter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Total Income</p>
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
              <p className="text-2xl font-bold text-slate-800">{filteredIncome.length}</p>
              <p className="text-xs text-slate-400 mt-1">total records</p>
            </div>
          </div>

          {/* Chart with built-in period selector */}
          <IncomeChart
            income={filteredIncome}
            allIncome={incomeList}
            period={period}
            onPeriodChange={setPeriod}
          />

          {/* Month groups — same period filter applied */}
          <IncomeMonthGroup
            income={filteredIncome}
            onEdit={handleEdit}
            onDelete={(id) => setDeletingId(id)}
          />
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
