import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Scale,
  CreditCard,
} from "lucide-react";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Spinner } from "@/shared/atoms/Spinner/Spinner";
import { useAccounts, useAccountMutations } from "@/features/expenses/hooks/useAccounts";
import { useAccountSummary } from "./hooks/useAccountSummary";
import { AccountCard } from "./components/organisms/AccountCard";
import { AccountForm } from "./components/organisms/AccountForm";
import { apiClient } from "@/lib/api/client";
import { formatCAD } from "@/lib/helpers/currency";
import type { PaymentAccount } from "@/features/expenses/types/account.types";

// ─── Period helpers ──────────────────────────────────────────────────────────

type Period = "month" | "3months" | "all";

function getCurrentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}


// ─── Transaction row types ───────────────────────────────────────────────────

interface ExpenseRow {
  _id: string;
  amount: number;
  date: string;
  notes: string;
  owner: string;
  categoryId?: { name: string; emoji: string; color: string } | null;
  subcategory?: string;
}

interface IncomeRow {
  _id: string;
  amount: number;
  date: string;
  source: string;
  owner: string;
  type: string;
  notes?: string;
}

// ─── Empty state ─────────────────────────────────────────────────────────────

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="flex flex-col items-center justify-center py-24 text-center"
    >
      <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center mb-6">
        <CreditCard className="h-12 w-12 text-indigo-500" />
      </div>
      <h3 className="text-xl font-semibold text-slate-800 mb-2">
        No payment accounts yet
      </h3>
      <p className="text-slate-500 max-w-sm mb-6">
        Add your bank accounts, credit cards, and wallets to track where your money flows.
      </p>
      <Button onClick={onAdd}>
        <Plus className="h-4 w-4" />
        Create Your First Account
      </Button>
    </motion.div>
  );
}

// ─── Detail Panel ────────────────────────────────────────────────────────────

function DetailPanel({
  account,
  onClose,
}: {
  account: PaymentAccount;
  onClose: () => void;
}) {
  const [period, setPeriod] = useState<Period>("month");
  const [tab, setTab] = useState<"expenses" | "income">("expenses");

  const monthParam = period === "month" ? getCurrentMonth() : undefined;

  const { data: summary, isLoading: summaryLoading } = useAccountSummary(
    account._id,
    monthParam
  );

  // Fetch transactions by accountId
  const { data: expenses = [], isLoading: expensesLoading } = useQuery({
    queryKey: ["expenses", { accountId: account._id, month: monthParam }],
    queryFn: () =>
      apiClient
        .get<{ data: ExpenseRow[] }>("/expenses", {
          params: {
            accountId: account._id,
            ...(monthParam ? { month: monthParam } : {}),
          },
        })
        .then((r) => r.data.data),
    enabled: tab === "expenses",
  });

  const { data: incomeItems = [], isLoading: incomeLoading } = useQuery({
    queryKey: ["income", { accountId: account._id, month: monthParam }],
    queryFn: () =>
      apiClient
        .get<{ data: IncomeRow[] }>("/income", {
          params: {
            accountId: account._id,
            ...(monthParam ? { month: monthParam } : {}),
          },
        })
        .then((r) => r.data.data),
    enabled: tab === "income",
  });

  const remaining = summary?.remaining ?? 0;

  const periodLabel =
    period === "month"
      ? new Date().toLocaleDateString("en-CA", { month: "long", year: "numeric" })
      : period === "3months"
        ? "Last 3 Months"
        : "All Time";

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="overflow-hidden"
    >
      <div className="mt-6 rounded-2xl bg-white/70 backdrop-blur-xl border border-slate-200/80 shadow-[0_2px_16px_-4px_rgba(0,0,0,0.08)] p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{account.emoji}</span>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {account.name}
              </h2>
              <p className="text-sm text-slate-500">{periodLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Period pills */}
            {(["month", "3months", "all"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={[
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                  period === p
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                ].join(" ")}
              >
                {p === "month"
                  ? "This Month"
                  : p === "3months"
                    ? "Last 3 Months"
                    : "All Time"}
              </button>
            ))}
            <button
              onClick={onClose}
              className="ml-2 text-xs text-slate-400 hover:text-slate-600 transition-colors"
            >
              Close
            </button>
          </div>
        </div>

        {/* Summary chips */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="rounded-xl bg-gradient-to-br from-emerald-50 to-emerald-100/50 border border-emerald-200/60 p-4">
            <div className="flex items-center gap-2 text-emerald-600 mb-1">
              <ArrowDownLeft className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">
                Income Credited
              </span>
            </div>
            {summaryLoading ? (
              <div className="h-7 w-28 bg-emerald-200/50 rounded animate-pulse" />
            ) : (
              <p className="text-xl font-bold text-emerald-700">
                {formatCAD(summary?.totalIncome ?? 0)}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-gradient-to-br from-rose-50 to-rose-100/50 border border-rose-200/60 p-4">
            <div className="flex items-center gap-2 text-rose-600 mb-1">
              <ArrowUpRight className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">
                Expenses Charged
              </span>
            </div>
            {summaryLoading ? (
              <div className="h-7 w-28 bg-rose-200/50 rounded animate-pulse" />
            ) : (
              <p className="text-xl font-bold text-rose-700">
                {formatCAD(summary?.totalExpenses ?? 0)}
              </p>
            )}
          </div>

          <div
            className={`rounded-xl bg-gradient-to-br p-4 border ${
              remaining >= 0
                ? "from-emerald-50 to-teal-100/50 border-emerald-200/60"
                : "from-rose-50 to-orange-100/50 border-rose-200/60"
            }`}
          >
            <div
              className={`flex items-center gap-2 mb-1 ${
                remaining >= 0 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              <Scale className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">
                Remaining Balance
              </span>
            </div>
            {summaryLoading ? (
              <div className="h-7 w-28 bg-slate-200/50 rounded animate-pulse" />
            ) : (
              <p
                className={`text-xl font-bold ${
                  remaining >= 0 ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatCAD(remaining)}
              </p>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1 mb-4 w-fit">
          {(["expenses", "income"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={[
                "px-4 py-1.5 rounded-md text-sm font-medium transition-all",
                tab === t
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700",
              ].join(" ")}
            >
              {t === "expenses" ? "Expenses" : "Income"}
            </button>
          ))}
        </div>

        {/* Transaction list */}
        <AnimatePresence mode="wait">
          {tab === "expenses" ? (
            <motion.div
              key="expenses"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15 }}
            >
              {expensesLoading ? (
                <div className="flex justify-center py-8">
                  <Spinner size="md" />
                </div>
              ) : expenses.length === 0 ? (
                <p className="text-center text-slate-400 py-8 text-sm">
                  No expenses found for this account.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {expenses.map((exp) => (
                    <div
                      key={exp._id}
                      className="flex items-center justify-between py-3 px-1"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-lg">
                          {exp.categoryId?.emoji ?? ""}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-slate-800">
                            {exp.categoryId?.name ?? "Uncategorized"}
                            {exp.subcategory ? ` - ${exp.subcategory}` : ""}
                          </p>
                          <p className="text-xs text-slate-400">
                            {new Date(exp.date).toLocaleDateString("en-CA", {
                              month: "short",
                              day: "numeric",
                            })}
                            {exp.owner && (
                              <span className="ml-2 inline-block bg-slate-100 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-500">
                                {exp.owner}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-rose-600">
                        -{formatCAD(exp.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="income"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15 }}
            >
              {incomeLoading ? (
                <div className="flex justify-center py-8">
                  <Spinner size="md" />
                </div>
              ) : incomeItems.length === 0 ? (
                <p className="text-center text-slate-400 py-8 text-sm">
                  No income found for this account.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {incomeItems.map((inc) => (
                    <div
                      key={inc._id}
                      className="flex items-center justify-between py-3 px-1"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {inc.source || inc.type}
                        </p>
                        <p className="text-xs text-slate-400">
                          {new Date(inc.date).toLocaleDateString("en-CA", {
                            month: "short",
                            day: "numeric",
                          })}
                          {inc.owner && (
                            <span className="ml-2 inline-block bg-slate-100 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-500">
                              {inc.owner}
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-emerald-600">
                        +{formatCAD(inc.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// ─── Delete confirmation ─────────────────────────────────────────────────────

function DeleteConfirm({
  account,
  onConfirm,
  onCancel,
  isPending,
}: {
  account: PaymentAccount;
  onConfirm: () => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
      onClick={onCancel}
    >
      <div
        className="bg-white rounded-xl shadow-xl p-6 max-w-sm w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-slate-900 mb-2">
          Delete Account
        </h3>
        <p className="text-sm text-slate-600 mb-5">
          Are you sure you want to delete{" "}
          <strong>
            {account.emoji} {account.name}
          </strong>
          ? This will soft-delete the account. Existing transactions will retain
          their account reference.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={isPending}>
            Delete
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export function AccountsPage() {
  const { data: accounts = [], isLoading, isError } = useAccounts();
  const { deleteMutation } = useAccountMutations();

  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [editingAccount, setEditingAccount] = useState<PaymentAccount | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a._id === selectedAccountId) ?? null,
    [accounts, selectedAccountId]
  );

  const deleteTarget = useMemo(
    () => accounts.find((a) => a._id === deleteConfirmId) ?? null,
    [accounts, deleteConfirmId]
  );

  // Get summary for each card (current month)
  const currentMonth = getCurrentMonth();

  const handleDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await deleteMutation.mutateAsync(deleteConfirmId);
      toast.success("Account deleted.");
      if (selectedAccountId === deleteConfirmId) setSelectedAccountId(null);
      setDeleteConfirmId(null);
    } catch {
      toast.error("Failed to delete account.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-rose-600">Failed to load accounts. Please try again.</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Payment Accounts"
        subtitle="Track spending and income across all your accounts"
        showMonthPicker={false}
        actions={
          <Button onClick={() => { setEditingAccount(null); setShowForm(true); }}>
            <Plus className="h-4 w-4" />
            Add Account
          </Button>
        }
      />

      {accounts.length === 0 ? (
        <EmptyState onAdd={() => setShowForm(true)} />
      ) : (
        <>
          {/* Account cards grid */}
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.06 } },
            }}
          >
            {accounts.map((account) => (
              <motion.div
                key={account._id}
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  visible: { opacity: 1, y: 0, transition: { type: "spring", damping: 20, stiffness: 200 } },
                }}
                className="group"
              >
                <AccountCardWithSummary
                  account={account}
                  month={currentMonth}
                  isSelected={selectedAccountId === account._id}
                  onSelect={() =>
                    setSelectedAccountId((prev) =>
                      prev === account._id ? null : account._id
                    )
                  }
                  onEdit={() => {
                    setEditingAccount(account);
                    setShowForm(true);
                  }}
                  onDelete={() => setDeleteConfirmId(account._id)}
                />
              </motion.div>
            ))}
          </motion.div>

          {/* Detail panel */}
          <AnimatePresence>
            {selectedAccount && (
              <DetailPanel
                key={selectedAccount._id}
                account={selectedAccount}
                onClose={() => setSelectedAccountId(null)}
              />
            )}
          </AnimatePresence>
        </>
      )}

      {/* Form modal */}
      <AccountForm
        open={showForm}
        onClose={() => {
          setShowForm(false);
          setEditingAccount(null);
        }}
        account={editingAccount}
      />

      {/* Delete confirmation */}
      <AnimatePresence>
        {deleteTarget && (
          <DeleteConfirm
            account={deleteTarget}
            onConfirm={handleDelete}
            onCancel={() => setDeleteConfirmId(null)}
            isPending={deleteMutation.isPending}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Card wrapper that fetches its own summary ───────────────────────────────

function AccountCardWithSummary({
  account,
  month,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
}: {
  account: PaymentAccount;
  month: string;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { data: summary, isLoading } = useAccountSummary(account._id, month);

  return (
    <AccountCard
      account={account}
      summary={summary}
      summaryLoading={isLoading}
      isSelected={isSelected}
      onSelect={onSelect}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
}
