import { motion } from "framer-motion";
import { Pencil, Trash2, ArrowDownLeft, ArrowUpRight, Scale } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import type { PaymentAccount } from "@/features/expenses/types/account.types";
import { ACCOUNT_TYPE_META } from "@/features/expenses/types/account.types";
import type { AccountSummary } from "@/features/expenses/api/accounts.api";

interface AccountCardProps {
  account: PaymentAccount;
  summary: AccountSummary | undefined;
  summaryLoading: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function StatSkeleton() {
  return <div className="h-5 w-20 bg-slate-200 rounded animate-pulse" />;
}

export function AccountCard({
  account,
  summary,
  summaryLoading,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
}: AccountCardProps) {
  const meta = ACCOUNT_TYPE_META[account.type];
  const remaining = summary?.remaining ?? 0;

  return (
    <motion.div
      layout
      whileHover={{ scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={onSelect}
      className={[
        "relative cursor-pointer rounded-2xl bg-white/70 backdrop-blur-xl border transition-all duration-200 overflow-hidden",
        "shadow-[0_2px_16px_-4px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_32px_-8px_rgba(0,0,0,0.12)]",
        isSelected
          ? "border-indigo-400 ring-2 ring-indigo-200"
          : "border-slate-200/80 hover:border-slate-300",
      ].join(" ")}
    >
      {/* Colored left accent border */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1.5 rounded-l-2xl"
        style={{ backgroundColor: account.color || meta.color }}
      />

      <div className="p-5 pl-6">
        {/* Header row */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl" role="img" aria-label={account.type}>
              {account.emoji || meta.emoji}
            </span>
            <div>
              <h3 className="font-semibold text-slate-900 text-base leading-tight">
                {account.name}
              </h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: `${account.color || meta.color}18`,
                    color: account.color || meta.color,
                  }}
                >
                  {meta.label}
                </span>
                {account.lastFour && (
                  <span className="text-xs text-slate-400 font-mono tracking-wider">
                    ••••{account.lastFour}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
              aria-label={`Edit ${account.name}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              aria-label={`Delete ${account.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              <ArrowDownLeft className="h-3 w-3 text-emerald-500" />
              Income
            </div>
            {summaryLoading ? (
              <StatSkeleton />
            ) : (
              <span className="text-sm font-semibold text-emerald-600">
                {formatCAD(summary?.totalIncome ?? 0)}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              <ArrowUpRight className="h-3 w-3 text-rose-500" />
              Expenses
            </div>
            {summaryLoading ? (
              <StatSkeleton />
            ) : (
              <span className="text-sm font-semibold text-rose-600">
                {formatCAD(summary?.totalExpenses ?? 0)}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              <Scale className="h-3 w-3 text-slate-400" />
              Balance
            </div>
            {summaryLoading ? (
              <StatSkeleton />
            ) : (
              <span
                className={`text-sm font-semibold ${
                  remaining >= 0 ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {formatCAD(remaining)}
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
