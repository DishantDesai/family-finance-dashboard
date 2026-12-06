import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { OWNERS, INCOME_TYPES } from "@/lib/constants/enums";
import type { Owner, IncomeType } from "@/lib/constants/enums";
import { useIncomeMutation, useIncomeSources } from "../../hooks/useIncome";
import { useAccounts } from "@/features/expenses/hooks/useAccounts";
import type { Income, CreateIncomeDto } from "../../types/income.types";
import { accountIdOf } from "@/features/expenses/types/account.types";

interface IncomeFormProps {
  open: boolean;
  onClose: () => void;
  income?: Income | null;
}

const defaultForm = {
  amount: "",
  owner: "Dishant" as Owner,
  type: "salary" as IncomeType,
  source: "",
  date: new Date().toISOString().slice(0, 10),
  notes: "",
  accountId: null as string | null,
};

export function IncomeForm({ open, onClose, income }: IncomeFormProps) {
  const { createMutation, updateMutation } = useIncomeMutation();
  const { data: sourceSuggestions = [] } = useIncomeSources();
  const { data: accounts = [] } = useAccounts();
  const isEditing = Boolean(income);
  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    if (income) {
      setForm({
        amount: String(income.amount),
        owner: income.owner,
        type: income.type,
        source: income.source,
        date: income.date.slice(0, 10),
        notes: income.notes ?? "",
        accountId: accountIdOf(income.accountId),
      });
    } else {
      setForm(defaultForm);
    }
  }, [income, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount || !form.source || !form.date) {
      toast.error("Please fill in all required fields.");
      return;
    }

    const dto: CreateIncomeDto = {
      amount: parseFloat(form.amount),
      owner: form.owner,
      type: form.type,
      source: form.source,
      date: form.date,
      notes: form.notes,
      month: form.date.slice(0, 7),
      accountId: form.accountId || null,
    };

    try {
      if (isEditing && income) {
        await updateMutation.mutateAsync({ id: income._id, dto });
        toast.success("Income updated successfully.");
      } else {
        await createMutation.mutateAsync(dto);
        toast.success("Income added successfully.");
      }
      onClose();
    } catch {
      toast.error("Failed to save income. Please try again.");
    }
  };

  const ownerOptions = OWNERS.map((o) => ({ value: o, label: o }));
  const typeOptions = INCOME_TYPES.map((t) => ({
    value: t,
    label: t.charAt(0).toUpperCase() + t.slice(1),
  }));

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Income" : "Add Income"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="income-form" loading={isPending}>
            {isEditing ? "Save Changes" : "Add Income"}
          </Button>
        </>
      }
    >
      <form id="income-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Select
          label="Owner"
          options={ownerOptions}
          value={form.owner}
          onChange={(e) => setForm((f) => ({ ...f, owner: e.target.value as Owner }))}
        />

        <Select
          label="Type"
          options={typeOptions}
          value={form.type}
          onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as IncomeType }))}
        />

        <Input
          label="Source"
          placeholder="e.g. TD Bank Payroll"
          value={form.source}
          onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
          list="income-sources-list"
          required
        />
        <datalist id="income-sources-list">
          {sourceSuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>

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

        <Input
          label="Date"
          type="date"
          value={form.date}
          onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
          required
        />

        <Select
          label="Account (optional)"
          options={[
            { value: "", label: "No account" },
            ...accounts.map((a) => ({
              value: a._id,
              label: `${a.emoji} ${a.name}${a.lastFour ? ` ••${a.lastFour}` : ""}`,
            })),
          ]}
          value={form.accountId ?? ""}
          onChange={(e) =>
            setForm((f) => ({ ...f, accountId: e.target.value || null }))
          }
        />

        <Input
          label="Notes (optional)"
          placeholder="Any additional notes"
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
        />
      </form>
    </Modal>
  );
}
