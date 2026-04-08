import { Pencil, Trash2 } from "lucide-react";
import { CategoryBadge } from "@/shared/molecules/CategoryBadge/CategoryBadge";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { AmountDisplay } from "@/shared/molecules/AmountDisplay/AmountDisplay";
import { Button } from "@/shared/atoms/Button/Button";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { formatDate } from "@/lib/helpers/dates";
import type { Expense } from "../../types/expense.types";

interface ExpenseTableProps {
  expenses: Expense[];
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  searchText?: string;
}

export function ExpenseTable({ expenses, onEdit, onDelete, searchText = "" }: ExpenseTableProps) {
  const filtered = searchText
    ? expenses.filter((e) =>
        e.notes?.toLowerCase().includes(searchText.toLowerCase()) ||
        e.categoryId?.name?.toLowerCase().includes(searchText.toLowerCase())
      )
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
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="min-w-full divide-y divide-slate-100">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Date
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Category
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Owner
            </th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Amount
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Notes
            </th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {filtered.map((expense) => (
            <tr key={expense._id} className="hover:bg-slate-50 transition-colors">
              <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">
                {formatDate(expense.date)}
              </td>
              <td className="px-4 py-3">
                {expense.categoryId ? (
                  <CategoryBadge
                    emoji={expense.categoryId.emoji}
                    name={expense.categoryId.name}
                    color={expense.categoryId.color}
                  />
                ) : (
                  <span className="text-slate-400 text-xs">Uncategorized</span>
                )}
              </td>
              <td className="px-4 py-3">
                <Avatar name={expense.owner} size="sm" />
              </td>
              <td className="px-4 py-3 text-right">
                <AmountDisplay amount={expense.amount} />
              </td>
              <td className="px-4 py-3 text-sm text-slate-500 max-w-xs truncate">
                {expense.notes || "—"}
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit(expense)}
                    aria-label="Edit expense"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(expense._id)}
                    aria-label="Delete expense"
                    className="text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
