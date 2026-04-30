import { useState } from "react";
import { Pencil, Trash2, Copy } from "lucide-react";
import { Badge } from "@/shared/atoms/Badge/Badge";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { AmountDisplay } from "@/shared/molecules/AmountDisplay/AmountDisplay";
import { Button } from "@/shared/atoms/Button/Button";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import type { Income } from "../../types/income.types";
import type { IncomeType } from "@/lib/constants/enums";

const typeBadgeVariant: Record<
  IncomeType,
  "success" | "warning" | "accent" | "neutral"
> = {
  salary: "success",
  bonus: "accent",
  dividend: "warning",
  other: "neutral",
};

const typeLabel: Record<IncomeType, string> = {
  salary: "Salary",
  bonus: "Bonus",
  dividend: "Dividend",
  other: "Other",
};

interface IncomeTableProps {
  income: Income[];
  onEdit: (income: Income) => void;
  onDelete: (id: string) => void;
  onCopy: (income: Income, newDate: string) => void;
}

export function IncomeTable({
  income,
  onEdit,
  onDelete,
  onCopy,
}: IncomeTableProps) {
  const [copyingId, setCopyingId] = useState<string | null>(null);
  if (income.length === 0) {
    return (
      <EmptyState
        title="No income recorded"
        description="Add your income entries to track your earnings."
        icon="💰"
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
              Type
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Owner
            </th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Source
            </th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Amount
            </th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {income.map((item) => (
            <tr key={item._id} className="hover:bg-slate-50 transition-colors">
              <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">
                {item.date.slice(0, 10)}
              </td>
              <td className="px-4 py-3">
                <Badge variant={typeBadgeVariant[item.type]}>
                  {typeLabel[item.type]}
                </Badge>
              </td>
              <td className="px-4 py-3">
                <Avatar name={item.owner} size="sm" />
              </td>
              <td className="px-4 py-3 text-sm text-slate-700 max-w-xs truncate">
                {item.source}
              </td>
              <td className="px-4 py-3 text-right">
                <AmountDisplay amount={item.amount} showSign />
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end items-center gap-1">
                  {copyingId === item._id && (
                    <input
                      type="date"
                      autoFocus
                      defaultValue={item.date.slice(0, 10)}
                      onChange={(e) => {
                        if (e.target.value) {
                          onCopy(item, e.target.value);
                          setCopyingId(null);
                        }
                      }}
                      onBlur={() => setCopyingId(null)}
                      className="text-xs rounded-md border border-slate-200 px-2 py-1 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                      aria-label="Pick copy date"
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setCopyingId((cur) =>
                        cur === item._id ? null : item._id,
                      )
                    }
                    aria-label="Copy income to another date"
                    className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit(item)}
                    aria-label="Edit income"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(item._id)}
                    aria-label="Delete income"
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
