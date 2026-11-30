import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Trash2 } from "lucide-react";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { useAccounts } from "@/features/expenses/hooks/useAccounts";
import { OWNERS, type Owner } from "@/lib/constants/enums";
import { useSubscriptionMutations } from "../hooks/useSubscriptions";
import {
  BILLING_CYCLES,
  CYCLE_LABEL,
  KIND_META,
  SUBSCRIPTION_KINDS,
  SUBSCRIPTION_STATUSES,
  type BillingCycle,
  type Subscription,
  type SubscriptionInput,
  type SubscriptionKind,
  type SubscriptionStatus,
} from "../types/subscription.types";
import { todayIso } from "../utils/subscriptionMath";

interface SubscriptionFormModalProps {
  open: boolean;
  subscription: Subscription | null;
  onClose: () => void;
}

interface FormState {
  name: string;
  amount: string;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
  owner: Owner;
  kind: SubscriptionKind;
  status: SubscriptionStatus;
  trialEndsAt: string;
  accountId: string;
  notes: string;
}

const STATUS_LABEL = {
  active: "Active",
  trial: "Free trial",
  paused: "Paused",
  cancelled: "Cancelled",
} as const satisfies Record<SubscriptionStatus, string>;

function initialState(sub: Subscription | null): FormState {
  return {
    name: sub?.name ?? "",
    amount: sub ? String(sub.amount) : "",
    billingCycle: sub?.billingCycle ?? "monthly",
    nextRenewalDate: sub?.nextRenewalDate.slice(0, 10) ?? todayIso(),
    owner: sub?.owner ?? "Family",
    kind: sub?.kind ?? "other",
    status: sub?.status ?? "active",
    trialEndsAt: sub?.trialEndsAt?.slice(0, 10) ?? "",
    accountId: sub?.accountId?._id ?? "",
    notes: sub?.notes ?? "",
  };
}

function validate(form: FormState): string | null {
  if (!form.name.trim()) return "Give it a name";
  const amount = Number(form.amount);
  if (!Number.isFinite(amount) || amount < 0 || form.amount.trim() === "") return "Enter a valid amount";
  if (form.status === "trial") return form.trialEndsAt ? null : "When does the free trial end?";
  if (!form.nextRenewalDate) return "Pick the next renewal date";
  return null;
}

/** Remounted per subscription (via `key`) so the form state always starts from the record. */
function SubscriptionForm({ subscription, onClose }: Omit<SubscriptionFormModalProps, "open">) {
  const [form, setForm] = useState<FormState>(() => initialState(subscription));
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data: accounts } = useAccounts();
  const { createMutation, updateMutation, deleteMutation } = useSubscriptionMutations();
  const saving = createMutation.isPending || updateMutation.isPending;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validate(form);
    setFormError(problem);
    if (problem) return;

    const input: SubscriptionInput = {
      name: form.name.trim(),
      amount: Math.round(Number(form.amount) * 100) / 100,
      billingCycle: form.billingCycle,
      // A trial's first real charge lands the day it ends.
      nextRenewalDate: form.status === "trial" ? form.trialEndsAt : form.nextRenewalDate,
      owner: form.owner,
      kind: form.kind,
      status: form.status,
      trialEndsAt: form.status === "trial" ? form.trialEndsAt : null,
      accountId: form.accountId || null,
      notes: form.notes,
    };

    try {
      if (subscription) {
        await updateMutation.mutateAsync({ id: subscription._id, input });
        toast.success("Subscription updated");
      } else {
        await createMutation.mutateAsync(input);
        toast.success(`Tracking ${input.name}`);
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save");
    }
  };

  const handleDelete = async () => {
    if (!subscription) return;
    try {
      await deleteMutation.mutateAsync(subscription._id);
      toast.success(`Removed ${subscription.name}`);
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    }
  };

  return (
    <>
      <Modal
        open
        title={subscription ? `Edit ${subscription.name}` : "Add subscription"}
        onClose={onClose}
        footer={
          <div className="flex w-full items-center justify-between">
            {subscription ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="mr-1 h-4 w-4" /> Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" form="subscription-form" loading={saving}>
                {subscription ? "Save" : "Add"}
              </Button>
            </div>
          </div>
        }
      >
        <form id="subscription-form" onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <Input
              label="Name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Netflix, Spotify, Gym…"
              autoFocus
            />
          </div>
          <Input
            label="Amount (CAD)"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={form.amount}
            onChange={(e) => set("amount", e.target.value)}
          />
          <Select
            label="Billed every"
            value={form.billingCycle}
            onChange={(e) => set("billingCycle", e.target.value as BillingCycle)}
            options={BILLING_CYCLES.map((c) => ({ value: c, label: CYCLE_LABEL[c] }))}
          />
          <Select
            label="Status"
            value={form.status}
            onChange={(e) => set("status", e.target.value as SubscriptionStatus)}
            options={SUBSCRIPTION_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
          />
          {form.status === "trial" ? (
            <Input
              label="Free trial ends"
              type="date"
              value={form.trialEndsAt}
              onChange={(e) => set("trialEndsAt", e.target.value)}
            />
          ) : (
            <Input
              label="Next renewal"
              type="date"
              value={form.nextRenewalDate}
              onChange={(e) => set("nextRenewalDate", e.target.value)}
            />
          )}
          <Select
            label="Owner"
            value={form.owner}
            onChange={(e) => set("owner", e.target.value as Owner)}
            options={OWNERS.map((o) => ({ value: o, label: o }))}
          />
          <Select
            label="Type"
            value={form.kind}
            onChange={(e) => set("kind", e.target.value as SubscriptionKind)}
            options={SUBSCRIPTION_KINDS.map((k) => ({ value: k, label: `${KIND_META[k].emoji} ${KIND_META[k].label}` }))}
          />
          <div className="sm:col-span-2">
            <Select
              label="Charged to"
              placeholder="Not set"
              value={form.accountId}
              onChange={(e) => set("accountId", e.target.value)}
              options={(accounts ?? []).map((a) => ({ value: a._id, label: a.name }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Notes"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Shared with family, annual plan cheaper…"
            />
          </div>
          {form.status === "trial" && (
            <p className="text-xs text-slate-500 sm:col-span-2">
              The amount is what you'll be charged once the trial ends. Trials aren't counted in your
              monthly total until they convert.
            </p>
          )}
          {formError && (
            <p role="alert" className="text-sm font-medium text-rose-600 sm:col-span-2">
              {formError}
            </p>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${subscription?.name ?? "subscription"}?`}
        message="This removes it from your subscription list. Past expenses aren't affected. To keep a record, set its status to Cancelled instead."
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

export function SubscriptionFormModal({ open, subscription, onClose }: SubscriptionFormModalProps) {
  if (!open) return null;
  return <SubscriptionForm key={subscription?._id ?? "new"} subscription={subscription} onClose={onClose} />;
}
