import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { apiClient } from "@/lib/api/client";
import { OWNERS } from "@/lib/constants/enums";
import type { Owner } from "@/lib/constants/enums";
import { useExpensesMutation } from "../../hooks/useExpenses";
import type { Expense, CreateExpenseDto } from "../../types/expense.types";

interface Category {
  _id: string;
  name: string;
  emoji: string;
}

async function fetchCategories(): Promise<Category[]> {
  const res = await apiClient.get<{ data: Category[] }>("/categories");
  return res.data.data;
}

interface ExpenseFormProps {
  open: boolean;
  onClose: () => void;
  expense?: Expense | null;
}

function dateToMonth(dateStr: string): string {
  if (!dateStr) return "";
  return dateStr.slice(0, 7);
}

const defaultForm = {
  amount: "",
  owner: "Dishant" as Owner,
  categoryId: "",
  date: new Date().toISOString().slice(0, 10),
  notes: "",
};

export function ExpenseForm({ open, onClose, expense }: ExpenseFormProps) {
  const { createMutation, updateMutation } = useExpensesMutation();
  const isEditing = Boolean(expense);

  const [form, setForm] = useState(defaultForm);

  const { data: categories = [] } = useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: fetchCategories,
  });

  useEffect(() => {
    if (expense) {
      setForm({
        amount: String(expense.amount),
        owner: expense.owner,
        categoryId: expense.categoryId?._id ?? "",
        date: expense.date.slice(0, 10),
        notes: expense.notes ?? "",
      });
    } else {
      setForm(defaultForm);
    }
  }, [expense, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.amount || !form.categoryId || !form.date) {
      toast.error("Please fill in all required fields.");
      return;
    }

    const dto: CreateExpenseDto = {
      amount: parseFloat(form.amount),
      owner: form.owner,
      categoryId: form.categoryId,
      date: form.date,
      notes: form.notes,
      month: dateToMonth(form.date),
    };

    try {
      if (isEditing && expense) {
        await updateMutation.mutateAsync({ id: expense._id, dto });
        toast.success("Expense updated successfully.");
      } else {
        await createMutation.mutateAsync(dto);
        toast.success("Expense added successfully.");
      }
      onClose();
    } catch {
      toast.error("Failed to save expense. Please try again.");
    }
  };

  const ownerOptions = OWNERS.map((o) => ({ value: o, label: o }));
  const categoryOptions = categories.map((c) => ({
    value: c._id,
    label: `${c.emoji} ${c.name}`,
  }));

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Expense" : "Add Expense"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" loading={isPending}>
            {isEditing ? "Save Changes" : "Add Expense"}
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Amount (CAD)"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={form.amount}
          onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
          required
        />

        <Select
          label="Owner"
          options={ownerOptions}
          value={form.owner}
          onChange={(e) => setForm((f) => ({ ...f, owner: e.target.value as Owner }))}
        />

        <Select
          label="Category"
          placeholder="Select a category"
          options={categoryOptions}
          value={form.categoryId}
          onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
          required
        />

        <Input
          label="Date"
          type="date"
          value={form.date}
          onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
          required
        />

        <Input
          label="Notes (optional)"
          placeholder="e.g. Grocery run at Costco"
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
        />
      </form>
    </Modal>
  );
}
