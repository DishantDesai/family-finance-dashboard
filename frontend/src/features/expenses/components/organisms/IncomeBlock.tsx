import { Pencil, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { formatCAD } from "@/lib/helpers/currency";
import type { Income } from "@/features/income/types/income.types";
import type { IncomeType } from "@/lib/constants/enums";

const TYPE_LABEL: Record<IncomeType, string> = {
  salary: "Salary",
  bonus: "Bonus",
  dividend: "Dividend",
  other: "Other",
};

interface IncomeBlockProps {
  income: Income[];
  onEdit: (income: Income) => void;
  onDelete: (id: string) => void;
}

export function IncomeBlock({ income, onEdit, onDelete }: IncomeBlockProps) {
  if (income.length === 0) return null;

  return (
    <div className="relative bg-emerald-50/30">
      {/* Left emerald accent border */}
      <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-emerald-400/70" />

      {/* Section label */}
      <div className="flex items-center gap-2 px-4 pt-2 pb-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
          Income
        </span>
        <span className="text-[10px] text-emerald-500/70">
          {income.length} {income.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      <div className="divide-y divide-emerald-100/40">
        {income.map((item, index) => (
          <motion.div
            key={item._id}
            layout
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.04, duration: 0.2 }}
            className="group/row flex items-center gap-3 px-4 py-2.5 hover:bg-emerald-50/60 transition-colors duration-150"
          >
            {/* Source pill */}
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-emerald-100 to-emerald-200/80 flex items-center justify-center shrink-0 ring-1 ring-emerald-200/60">
              <span className="text-sm">💰</span>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-800 truncate">
                  {item.source}
                </span>
                <span className="shrink-0 rounded-full bg-emerald-100/80 px-2 py-0.5 text-[10px] font-medium text-emerald-700 leading-tight">
                  {TYPE_LABEL[item.type]}
                </span>
              </div>
              {item.notes && (
                <p className="text-xs text-slate-400 truncate mt-0.5 max-w-[280px]">
                  {item.notes}
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* Account chip */}
              {item.accountId && (
                <div
                  className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white shrink-0"
                  style={{
                    backgroundColor: (item.accountId as { color: string })
                      .color,
                  }}
                  title={(item.accountId as { name: string }).name}
                >
                  <span>{(item.accountId as { emoji: string }).emoji}</span>
                  <span className="max-w-[60px] truncate">
                    {(item.accountId as { name: string }).name}
                  </span>
                  {(item.accountId as { lastFour?: string }).lastFour && (
                    <span className="opacity-70">
                      ···{(item.accountId as { lastFour: string }).lastFour}
                    </span>
                  )}
                </div>
              )}
              <Avatar name={item.owner} size="sm" />
              <span className="text-[15px] font-bold tabular-nums text-emerald-600 min-w-[80px] text-right">
                +{formatCAD(item.amount)}
              </span>

              <div className="flex items-center gap-1 opacity-0 group-hover/row:opacity-100 transition-opacity duration-150">
                <button
                  onClick={() => onEdit(item)}
                  aria-label="Edit income"
                  className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-100/70 transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onDelete(item._id)}
                  aria-label="Delete income"
                  className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
