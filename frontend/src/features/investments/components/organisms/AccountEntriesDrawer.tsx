import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Pencil, Trash2, Check, Inbox } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/shared/atoms/Button/Button";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { formatCAD } from "@/lib/helpers/currency";
import { useEntriesByAccount, usePortfolioEntryMutations } from "../../hooks/useInvestments";
import { ENTRY_TYPE_LABELS } from "./PortfolioEntryForm";
import type {
  PortfolioAccount,
  PortfolioEntry,
  EntryType,
} from "../../types/investment.types";

interface Props {
  open: boolean;
  account: PortfolioAccount | null;
  onClose: () => void;
}

const ENTRY_TYPES_REGISTERED: EntryType[] = [
  "balance_snapshot",
  "contribution",
  "employer_match",
  "bonus_contribution",
  "withdrawal",
];
const ENTRY_TYPES_SAVINGS: EntryType[] = ["balance_snapshot", "withdrawal"];

function availableEntryTypes(account: PortfolioAccount | null): EntryType[] {
  if (!account) return ENTRY_TYPES_REGISTERED;
  if (account.type === "savings") return ENTRY_TYPES_SAVINGS;
  return ENTRY_TYPES_REGISTERED;
}

export function AccountEntriesDrawer({ open, account, onClose }: Props) {
  const accountId = account?._id ?? "";
  const { data: entries = [], isLoading } = useEntriesByAccount(accountId);
  const { updateMutation, deleteMutation } = usePortfolioEntryMutations();

  const [editingId, setEditingId] = useState<string | null>(null);

  // Reset any in-flight edit when the drawer target changes or closes.
  useEffect(() => {
    setEditingId(null);
  }, [accountId, open]);

  const sorted = useMemo(
    () =>
      [...entries].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [entries]
  );

  const typeOptions = useMemo(
    () =>
      availableEntryTypes(account).map((t) => ({
        value: t,
        label: ENTRY_TYPE_LABELS[t],
      })),
    [account]
  );

  const handleDelete = (entry: PortfolioEntry) => {
    if (!window.confirm("Delete this entry? This cannot be undone.")) return;
    deleteMutation.mutate(
      { id: entry._id, accountId },
      {
        onSuccess: () => toast.success("Entry deleted."),
        onError: () => toast.error("Failed to delete entry."),
      }
    );
  };

  return (
    <AnimatePresence>
      {open && account && (
        <motion.div
          key="entries-drawer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 260 }}
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Entries for ${account.name}`}
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {account.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {sorted.length} {sorted.length === 1 ? "entry" : "entries"}
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4">
              {isLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-16 animate-pulse rounded-xl bg-slate-100"
                    />
                  ))}
                </div>
              ) : sorted.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center">
                  <Inbox className="h-8 w-8 text-slate-300" />
                  <p className="text-sm font-medium text-slate-600">
                    No entries yet
                  </p>
                  <p className="text-xs text-slate-400">
                    Entries you add for this account will appear here.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {sorted.map((entry) => (
                    <li key={entry._id}>
                      {editingId === entry._id ? (
                        <EntryEditRow
                          entry={entry}
                          typeOptions={typeOptions}
                          saving={updateMutation.isPending}
                          onCancel={() => setEditingId(null)}
                          onSave={(dto) => {
                            updateMutation.mutate(
                              { id: entry._id, dto: { ...dto, accountId } },
                              {
                                onSuccess: () => {
                                  toast.success("Entry updated.");
                                  setEditingId(null);
                                },
                                onError: () =>
                                  toast.error("Failed to update entry."),
                              }
                            );
                          }}
                        />
                      ) : (
                        <EntryRow
                          entry={entry}
                          onEdit={() => setEditingId(entry._id)}
                          onDelete={() => handleDelete(entry)}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── Display Row ──────────────────────────────────────────────────────────

function EntryRow({
  entry,
  onEdit,
  onDelete,
}: {
  entry: PortfolioEntry;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isNegative = entry.type === "withdrawal";
  return (
    <div className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/70 p-3.5 shadow-sm backdrop-blur-xl transition-colors hover:bg-slate-50/70">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tabular-nums text-slate-800">
            {isNegative ? "−" : ""}
            {formatCAD(entry.amount)}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
            {ENTRY_TYPE_LABELS[entry.type]}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
          {entry.date.slice(0, 10)}
        </p>
        {entry.notes && (
          <p className="mt-1 truncate text-xs text-slate-500">{entry.notes}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          onClick={onEdit}
          className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Edit entry"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={onDelete}
          className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-500"
          aria-label="Delete entry"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Inline Edit Row ──────────────────────────────────────────────────────

function EntryEditRow({
  entry,
  typeOptions,
  saving,
  onSave,
  onCancel,
}: {
  entry: PortfolioEntry;
  typeOptions: Array<{ value: string; label: string }>;
  saving: boolean;
  onSave: (dto: {
    date: string;
    type: EntryType;
    amount: number;
    notes?: string;
  }) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(entry.date.slice(0, 10));
  const [type, setType] = useState<EntryType>(entry.type);
  const [amount, setAmount] = useState(String(entry.amount));
  const [notes, setNotes] = useState(entry.notes ?? "");

  const handleSave = () => {
    const parsed = Number(amount);
    if (!Number.isFinite(parsed)) {
      toast.error("Enter a valid amount.");
      return;
    }
    onSave({
      date,
      type,
      amount: parsed,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
      <div className="grid grid-cols-2 gap-2">
        <Input
          label="Amount ($)"
          type="number"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <Input
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      <Select
        label="Type"
        value={type}
        onChange={(e) => setType(e.target.value as EntryType)}
        options={typeOptions}
      />
      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-slate-700">Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" onClick={handleSave} loading={saving}>
          <Check className="h-3.5 w-3.5" />
          Save
        </Button>
      </div>
    </div>
  );
}
