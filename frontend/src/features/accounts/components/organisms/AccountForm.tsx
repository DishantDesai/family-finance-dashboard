import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { useAccountMutations } from "@/features/expenses/hooks/useAccounts";
import type { PaymentAccount, AccountType, CreateAccountDto } from "@/features/expenses/types/account.types";
import { ACCOUNT_TYPE_META } from "@/features/expenses/types/account.types";

interface AccountFormProps {
  open: boolean;
  onClose: () => void;
  account?: PaymentAccount | null;
}

const ACCOUNT_TYPES = Object.keys(ACCOUNT_TYPE_META) as AccountType[];

const defaultForm = {
  name: "",
  type: "debit_card" as AccountType,
  emoji: "",
  color: "#6366f1",
  lastFour: "",
};

export function AccountForm({ open, onClose, account }: AccountFormProps) {
  const { createMutation, updateMutation } = useAccountMutations();
  const isEditing = Boolean(account);
  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    if (account) {
      setForm({
        name: account.name,
        type: account.type,
        emoji: account.emoji || "",
        color: account.color || "#6366f1",
        lastFour: account.lastFour || "",
      });
    } else {
      setForm(defaultForm);
    }
  }, [account, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Account name is required.");
      return;
    }

    const meta = ACCOUNT_TYPE_META[form.type];
    const dto: CreateAccountDto = {
      name: form.name.trim(),
      type: form.type,
      emoji: form.emoji || meta.emoji,
      color: form.color || meta.color,
      lastFour: form.lastFour || undefined,
    };

    try {
      if (isEditing && account) {
        await updateMutation.mutateAsync({ id: account._id, dto });
        toast.success("Account updated successfully.");
      } else {
        await createMutation.mutateAsync(dto);
        toast.success("Account created successfully.");
      }
      onClose();
    } catch {
      toast.error("Failed to save account. Please try again.");
    }
  };

  // Auto-fill emoji and color when type changes (only for new accounts)
  const handleTypeChange = (newType: AccountType) => {
    const meta = ACCOUNT_TYPE_META[newType];
    setForm((f) => ({
      ...f,
      type: newType,
      emoji: f.emoji && f.emoji !== ACCOUNT_TYPE_META[f.type].emoji ? f.emoji : meta.emoji,
      color: f.color && f.color !== ACCOUNT_TYPE_META[f.type].color ? f.color : meta.color,
    }));
  };

  const typeOptions = ACCOUNT_TYPES.map((t) => ({
    value: t,
    label: ACCOUNT_TYPE_META[t].label,
  }));

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Account" : "Add Account"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="account-form" loading={isPending}>
            {isEditing ? "Save Changes" : "Create Account"}
          </Button>
        </>
      }
    >
      <form id="account-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Account Name"
          placeholder="e.g. TD Visa Infinite"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          required
        />

        <Select
          label="Type"
          options={typeOptions}
          value={form.type}
          onChange={(e) => handleTypeChange(e.target.value as AccountType)}
        />

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Emoji"
            placeholder={ACCOUNT_TYPE_META[form.type].emoji}
            value={form.emoji}
            onChange={(e) => setForm((f) => ({ ...f, emoji: e.target.value }))}
          />

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700">Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer"
              />
              <span className="text-xs text-slate-500 font-mono">{form.color}</span>
            </div>
          </div>
        </div>

        <Input
          label="Last 4 Digits (optional)"
          placeholder="1234"
          maxLength={4}
          pattern="\d{0,4}"
          value={form.lastFour}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 4);
            setForm((f) => ({ ...f, lastFour: v }));
          }}
        />
      </form>
    </Modal>
  );
}
