import { useState } from "react";
import { useAppSelector } from "@/store";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import toast from "react-hot-toast";
import { useExpenses, useExpensesMutation } from "./hooks/useExpenses";
import { useExpenseFilters } from "./hooks/useExpenseFilters";
import { ExpenseFilterBar } from "./components/organisms/ExpenseFilterBar";
import { ExpenseTable } from "./components/organisms/ExpenseTable";
import { ExpenseForm } from "./components/organisms/ExpenseForm";
import { BudgetAlertBanner } from "./components/molecules/BudgetAlertBanner";
import type { Expense } from "./types/expense.types";

export function ExpensesPage() {
  const selectedMonth = useAppSelector((s) => s.ui.selectedMonth);
  const { filters } = useExpenseFilters();

  const { data: expenses = [], isLoading } = useExpenses(
    selectedMonth,
    filters.owner,
    filters.categoryId
  );

  const { deleteMutation } = useExpensesMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setIsFormOpen(true);
  };

  const handleAddNew = () => {
    setEditingExpense(null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingExpense(null);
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
        actions={
          <Button onClick={handleAddNew} size="sm">
            + Add Expense
          </Button>
        }
      />

      <BudgetAlertBanner month={selectedMonth} />

      <ExpenseFilterBar />

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <ExpenseTable
          expenses={expenses}
          onEdit={handleEdit}
          onDelete={(id) => setDeletingId(id)}
          searchText={filters.searchText}
        />
      )}

      <ExpenseForm
        open={isFormOpen}
        onClose={handleCloseForm}
        expense={editingExpense}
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
