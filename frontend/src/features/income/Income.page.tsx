import { useState } from "react";
import { useAppSelector } from "@/store";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import toast from "react-hot-toast";
import { useIncome, useIncomeMutation } from "./hooks/useIncome";
import { IncomeFilterBar } from "./components/organisms/IncomeFilterBar";
import { IncomeTable } from "./components/organisms/IncomeTable";
import { IncomeForm } from "./components/organisms/IncomeForm";
import type { Income } from "./types/income.types";
import type { Owner, IncomeType } from "@/lib/constants/enums";
import { useAppSelector as useSelector } from "@/store";

export function IncomePage() {
  const selectedMonth = useAppSelector((s) => s.ui.selectedMonth);
  const filters = useSelector((s) => s.income.filters);

  const { data: incomeList = [], isLoading } = useIncome(
    selectedMonth,
    filters.owner as Owner | "all",
    filters.type as IncomeType | "all"
  );

  const { deleteMutation } = useIncomeMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleEdit = (income: Income) => {
    setEditingIncome(income);
    setIsFormOpen(true);
  };

  const handleAddNew = () => {
    setEditingIncome(null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingIncome(null);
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

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Income"
        subtitle="Track all income sources for your family"
        actions={
          <Button onClick={handleAddNew} size="sm">
            + Add Income
          </Button>
        }
      />

      <IncomeFilterBar />

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <IncomeTable
          income={incomeList}
          onEdit={handleEdit}
          onDelete={(id) => setDeletingId(id)}
        />
      )}

      <IncomeForm
        open={isFormOpen}
        onClose={handleCloseForm}
        income={editingIncome}
      />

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
