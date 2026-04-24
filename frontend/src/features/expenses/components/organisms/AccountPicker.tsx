import { useState } from "react";
import { Plus, X, Check, CreditCard } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { useAccounts, useAccountMutations } from "../../hooks/useAccounts";
import {
  ACCOUNT_TYPE_META,
  type AccountType,
  type PaymentAccount,
} from "../../types/account.types";

interface AccountPickerProps {
  selectedAccountId: string | null;
  onChange: (accountId: string | null) => void;
}

const ACCOUNT_TYPES = Object.entries(ACCOUNT_TYPE_META) as [
  AccountType,
  { label: string; emoji: string; color: string },
][];

const COLOR_OPTIONS = [
  "#6366f1", "#0ea5e9", "#10b981", "#f59e0b",
  "#ef4444", "#ec4899", "#8b5cf6", "#64748b",
];

function AccountChip({
  account,
  selected,
  onSelect,
  onDeselect,
}: {
  account: PaymentAccount;
  selected: boolean;
  onSelect: () => void;
  onDeselect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={selected ? onDeselect : onSelect}
      className={[
        "flex items-center gap-2 px-3 py-2 rounded-xl border-2 text-sm font-medium transition-all duration-150",
        selected
          ? "border-transparent text-white shadow-sm"
          : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white",
      ].join(" ")}
      style={selected ? { backgroundColor: account.color, borderColor: account.color } : {}}
    >
      <span className="text-base leading-none">{account.emoji}</span>
      <span className="truncate max-w-[100px]">{account.name}</span>
      {account.lastFour && (
        <span className={["text-[11px]", selected ? "text-white/70" : "text-slate-400"].join(" ")}>
          ···{account.lastFour}
        </span>
      )}
      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
    </button>
  );
}

function NewAccountForm({ onCreated }: { onCreated: (account: PaymentAccount) => void }) {
  const { createMutation } = useAccountMutations();
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("credit_card");
  const [lastFour, setLastFour] = useState("");
  const [color, setColor] = useState("#6366f1");

  const handleCreate = async () => {
    if (!name.trim()) return;
    try {
      const account = await createMutation.mutateAsync({
        name: name.trim(),
        type,
        emoji: ACCOUNT_TYPE_META[type].emoji,
        color,
        lastFour: lastFour.trim() || undefined,
      });
      toast.success(`Account "${name.trim()}" added.`);
      onCreated(account);
    } catch {
      toast.error("Failed to create account.");
    }
  };

  const showLastFour = type === "credit_card" || type === "debit_card";

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.15 }}
      className="rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
    >
      <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">New Account</p>

      {/* Type selector */}
      <div className="grid grid-cols-3 gap-1.5">
        {ACCOUNT_TYPES.map(([t, meta]) => (
          <button
            key={t}
            type="button"
            onClick={() => { setType(t); setColor(meta.color); }}
            className={[
              "flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-all",
              type === t
                ? "border-transparent text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
            ].join(" ")}
            style={type === t ? { backgroundColor: meta.color } : {}}
          >
            <span>{meta.emoji}</span>
            <span className="truncate">{meta.label}</span>
          </button>
        ))}
      </div>

      {/* Name + last four */}
      <div className="flex gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleCreate(); } }}
          placeholder="e.g. TD Visa, RBC Chequing"
          autoFocus
          className="flex-1 text-sm px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
        />
        {showLastFour && (
          <input
            type="text"
            value={lastFour}
            onChange={(e) => setLastFour(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="1234"
            maxLength={4}
            className="w-16 text-sm px-2 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white text-center tracking-widest"
          />
        )}
      </div>

      {/* Color picker */}
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-slate-400 uppercase tracking-wider font-medium shrink-0">Color</span>
        <div className="flex gap-1.5">
          {COLOR_OPTIONS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className="h-5 w-5 rounded-full transition-transform hover:scale-110"
              style={{ backgroundColor: c, outline: color === c ? `2px solid ${c}` : "none", outlineOffset: "2px" }}
            />
          ))}
        </div>
      </div>

      {/* Action */}
      <button
        type="button"
        onClick={handleCreate}
        disabled={!name.trim() || createMutation.isPending}
        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
      >
        {createMutation.isPending ? (
          <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
        Add Account
      </button>
    </motion.div>
  );
}

export function AccountPicker({ selectedAccountId, onChange }: AccountPickerProps) {
  const { data: accounts = [] } = useAccounts();
  const [showNewForm, setShowNewForm] = useState(false);

  const selectedAccount = accounts.find((a) => a._id === selectedAccountId) ?? null;

  // Group by type
  const grouped = ACCOUNT_TYPES.reduce(
    (acc, [type]) => {
      const group = accounts.filter((a) => a.type === type);
      if (group.length) acc[type] = group;
      return acc;
    },
    {} as Record<AccountType, PaymentAccount[]>
  );

  const hasAccounts = accounts.length > 0;

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        Payment Account <span className="text-slate-400 font-normal">(optional)</span>
      </label>

      {/* Selected chip or prompt */}
      {selectedAccount ? (
        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-white"
            style={{ backgroundColor: selectedAccount.color }}
          >
            <span>{selectedAccount.emoji}</span>
            <span>{selectedAccount.name}</span>
            {selectedAccount.lastFour && (
              <span className="text-white/70 text-[11px]">···{selectedAccount.lastFour}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="h-7 w-7 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors"
          >
            <X className="h-3.5 w-3.5 text-slate-500" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <CreditCard className="h-3.5 w-3.5" />
          <span>No account selected — click one below or add new</span>
        </div>
      )}

      {/* Grouped account chips */}
      {hasAccounts && (
        <div className="space-y-2">
          {Object.entries(grouped).map(([type, group]) => (
            <div key={type}>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                {ACCOUNT_TYPE_META[type as AccountType].label}
              </p>
              <div className="flex flex-wrap gap-2">
                {group.map((account) => (
                  <AccountChip
                    key={account._id}
                    account={account}
                    selected={selectedAccountId === account._id}
                    onSelect={() => onChange(account._id)}
                    onDeselect={() => onChange(null)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add new toggle */}
      <button
        type="button"
        onClick={() => setShowNewForm((o) => !o)}
        className="flex items-center gap-1.5 text-xs text-indigo-500 hover:text-indigo-700 font-medium transition-colors"
      >
        {showNewForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
        {showNewForm ? "Cancel" : hasAccounts ? "Add another account" : "Add your first account"}
      </button>

      <AnimatePresence>
        {showNewForm && (
          <NewAccountForm
            onCreated={(account) => {
              onChange(account._id);
              setShowNewForm(false);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
