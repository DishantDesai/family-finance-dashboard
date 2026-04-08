import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Button } from "@/shared/atoms/Button/Button";
import { MonthPicker } from "@/shared/molecules/MonthPicker/MonthPicker";
import { ACCOUNT_LABELS } from "@/lib/constants/enums";
import type { AccountType } from "@/lib/constants/enums";
import { useInvestmentMutation } from "../../hooks/useInvestments";
import type { Investment, CreateSnapshotDto } from "../../types/investment.types";

interface SnapshotFormProps {
  open: boolean;
  onClose: () => void;
  accountType?: AccountType;
  snapshot?: Investment | null;
}

const defaultForm = {
  month: new Date().toISOString().slice(0, 7),
  balance: "",
  contribution: "",
  withdrawals: "",
  notes: "",
};

export function SnapshotForm({ open, onClose, accountType, snapshot }: SnapshotFormProps) {
  const { createMutation, updateMutation } = useInvestmentMutation();
  const isEditing = Boolean(snapshot);
  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    if (snapshot) {
      setForm({
        month: snapshot.month,
        balance: String(snapshot.balance),
        contribution: String(snapshot.contribution),
        withdrawals: String(snapshot.withdrawals),
        notes: snapshot.notes ?? "",
      });
    } else {
      setForm(defaultForm);
    }
  }, [snapshot, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountType || !form.balance || !form.month) {
      toast.error("Please fill in all required fields.");
      return;
    }

    const dto: CreateSnapshotDto = {
      accountType,
      month: form.month,
      balance: parseFloat(form.balance),
      contribution: parseFloat(form.contribution) || 0,
      withdrawals: parseFloat(form.withdrawals) || 0,
      notes: form.notes,
    };

    try {
      if (isEditing && snapshot) {
        await updateMutation.mutateAsync({ id: snapshot._id, dto });
        toast.success("Snapshot updated.");
      } else {
        await createMutation.mutateAsync(dto);
        toast.success("Snapshot added.");
      }
      onClose();
    } catch {
      toast.error("Failed to save snapshot. Please try again.");
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  const accountLabel = accountType ? ACCOUNT_LABELS[accountType] : "";

  return (
    <Modal
      open={open}
      title={isEditing ? `Edit Snapshot — ${accountLabel}` : `Add Snapshot — ${accountLabel}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="snapshot-form" loading={isPending}>
            {isEditing ? "Save Changes" : "Add Snapshot"}
          </Button>
        </>
      }
    >
      <form id="snapshot-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700">Month</label>
          <MonthPicker
            value={form.month}
            onChange={(m) => setForm((f) => ({ ...f, month: m }))}
          />
        </div>

        <Input
          label="Balance (CAD)"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={form.balance}
          onChange={(e) => setForm((f) => ({ ...f, balance: e.target.value }))}
          required
        />

        <Input
          label="Contribution this month (CAD)"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={form.contribution}
          onChange={(e) => setForm((f) => ({ ...f, contribution: e.target.value }))}
        />

        <Input
          label="Withdrawals (CAD)"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={form.withdrawals}
          onChange={(e) => setForm((f) => ({ ...f, withdrawals: e.target.value }))}
        />

        <Input
          label="Notes (optional)"
          placeholder="Any notes about this snapshot"
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
        />
      </form>
    </Modal>
  );
}
