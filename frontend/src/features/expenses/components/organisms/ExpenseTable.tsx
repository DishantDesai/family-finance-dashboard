import { Pencil, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { formatCAD } from "@/lib/helpers/currency";
import type { Expense } from "../../types/expense.types";

interface ExpenseTableProps {
  expenses: Expense[];
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  searchText?: string;
  showDate?: boolean;
}

export function ExpenseTable({
  expenses,
  onEdit,
  onDelete,
  searchText = "",
}: ExpenseTableProps) {
  const filtered = searchText
    ? expenses.filter((e) => {
        const q = searchText.toLowerCase();
        return (
          e.notes?.toLowerCase().includes(q) ||
          e.categoryId?.name?.toLowerCase().includes(q) ||
          e.subcategory?.toLowerCase().includes(q)
        );
      })
    : expenses;

  if (filtered.length === 0) {
    return (
      <EmptyState
        title="No expenses found"
        description="Try adjusting your filters or add a new expense."
        icon="💸"
      />
    );
  }

  return (
    <div className="divide-y divide-slate-100/70">
      {filtered.map((expense, index) => {
        const color = expense.categoryId?.color ?? "#94a3b8";
        const emoji = expense.categoryId?.emoji ?? "💸";
        const categoryName = expense.categoryId?.name ?? "Uncategorized";

        return (
          <motion.div
            key={expense._id}
            layout
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.04, duration: 0.2 }}
            className="group/row relative flex items-center gap-3 px-4 py-3 hover:bg-slate-50/70 transition-colors duration-150 cursor-default"
          >
            {/* Left color bar */}
            <div
              className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full"
              style={{ backgroundColor: color }}
            />

            {/* Category icon */}
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: `linear-gradient(135deg, ${color}15, ${color}35)`,
              }}
            >
              <span className="text-xl leading-none">{emoji}</span>
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-800 truncate">
                  {categoryName}
                </span>
                {expense.subcategory && (
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 leading-tight">
                    {expense.subcategory}
                  </span>
                )}
              </div>
              {expense.notes && (
                <p className="text-xs text-slate-400 truncate mt-0.5 max-w-[280px]">
                  {expense.notes}
                </p>
              )}
            </div>

            {/* Right side */}
            <div className="flex items-center gap-3 shrink-0">
              {/* Account chip */}
              {expense.accountId && (
                <div
                  className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white shrink-0"
                  style={{ backgroundColor: (expense.accountId as { color: string }).color }}
                  title={(expense.accountId as { name: string }).name}
                >
                  <span>{(expense.accountId as { emoji: string }).emoji}</span>
                  <span className="max-w-[60px] truncate">{(expense.accountId as { name: string }).name}</span>
                  {(expense.accountId as { lastFour?: string }).lastFour && (
                    <span className="opacity-70">···{(expense.accountId as { lastFour: string }).lastFour}</span>
                  )}
                </div>
              )}
              <Avatar name={expense.owner} size="sm" />

              <span className="text-[15px] font-bold tabular-nums text-slate-800 min-w-[80px] text-right">
                {formatCAD(expense.amount)}
              </span>

              {/* Action buttons — visible on hover */}
              <div className="flex items-center gap-1 opacity-0 group-hover/row:opacity-100 transition-opacity duration-150">
                <button
                  onClick={() => onEdit(expense)}
                  aria-label={`Edit ${categoryName} expense`}
                  className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onDelete(expense._id)}
                  aria-label={`Delete ${categoryName} expense`}
                  className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
