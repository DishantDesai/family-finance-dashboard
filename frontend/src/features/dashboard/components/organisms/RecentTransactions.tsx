import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { AmountDisplay } from "@/shared/molecules/AmountDisplay/AmountDisplay";
import { formatDate } from "@/lib/helpers/dates";
import type { RecentTransaction } from "../../types/dashboard.types";

interface RecentTransactionsProps {
  expenses?: RecentTransaction[];
  income?: RecentTransaction[];
}

export function RecentTransactions({ expenses = [], income = [] }: RecentTransactionsProps) {
  const all = [
    ...expenses.map((e) => ({ ...e, kind: "expense" as const })),
    ...income.map((i) => ({ ...i, kind: "income" as const })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Recent Transactions</h3>
      {all.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">No transactions this month</p>
      ) : (
        <ul className="divide-y divide-slate-50">
          {all.map((tx) => (
            <li key={tx._id} className="flex items-center gap-3 py-3">
              <Avatar name={tx.owner ?? "F"} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 truncate">
                  {tx.kind === "expense"
                    ? `${tx.categoryId?.emoji ?? ""} ${tx.categoryId?.name ?? "Expense"}`
                    : `${tx.type ?? "Income"} — ${tx.source ?? ""}`}
                </p>
                <p className="text-xs text-slate-400">{formatDate(tx.date)}</p>
              </div>
              <AmountDisplay
                amount={tx.kind === "expense" ? -tx.amount : tx.amount}
                showSign
                className="text-sm"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
