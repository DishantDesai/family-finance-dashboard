import { useState, useMemo } from "react";
import { Plus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { formatCAD } from "@/lib/helpers/currency";
import { ExpenseTable } from "./ExpenseTable";
import type { Expense } from "../../types/expense.types";

interface DateGroup {
  date: string; // ISO YYYY-MM-DD
  label: string; // e.g. "Mon · Apr 18"
  total: number;
  items: Expense[];
}

interface ExpenseMonthGroupProps {
  expenses: Expense[];
  searchText?: string;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onAddForDate: (date: string) => void;
}

function formatDateLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (isSameDay(d, today)) return "Today";
  if (isSameDay(d, yesterday)) return "Yesterday";

  return d.toLocaleDateString("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function DateSection({
  group,
  monthTotal,
  searchText,
  onEdit,
  onDelete,
  onAddForDate,
}: {
  group: DateGroup;
  monthTotal: number;
  searchText?: string;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onAddForDate: (date: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const pct =
    monthTotal > 0 ? Math.min(100, (group.total / monthTotal) * 100) : 0;

  return (
    <div>
      {/* Date group header */}
      <div className="bg-slate-50/60 border-y border-slate-100/80 group/date">
        <div
          className="flex items-center px-4 py-2 cursor-pointer"
          onClick={() => setOpen((o) => !o)}
        >
          {/* Clickable date label — opens add form */}
          <button
            onClick={(e) => { e.stopPropagation(); onAddForDate(group.date); }}
            className="text-xs font-bold text-slate-700 hover:text-indigo-600 transition-colors mr-2"
          >
            {group.label}
          </button>

          <span className="text-[11px] text-slate-400 flex-1">
            {group.items.length}{" "}
            {group.items.length === 1 ? "entry" : "entries"}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-bold text-rose-600 tabular-nums">
              {formatCAD(group.total)}
            </span>
            <button
              onClick={() => onAddForDate(group.date)}
              title={`Add expense on ${group.label}`}
              className="h-6 w-6 rounded-full bg-indigo-50 text-indigo-400 flex items-center justify-center
                         opacity-40 group-hover/date:opacity-100 hover:bg-indigo-100 hover:text-indigo-600
                         transition-all duration-150 shrink-0"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Daily share-of-month progress ribbon */}
        <div
          className="mx-4 mb-1.5 h-0.5 rounded-full bg-rose-100/60 overflow-hidden"
          aria-hidden="true"
        >
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="h-full rounded-full bg-rose-400"
          />
        </div>
      </div>

      {/* Expense rows */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <ExpenseTable
              expenses={group.items}
              onEdit={onEdit}
              onDelete={onDelete}
              searchText={searchText}
              showDate={false}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ExpenseMonthGroup({
  expenses,
  searchText,
  onEdit,
  onDelete,
  onAddForDate,
}: ExpenseMonthGroupProps) {
  const dateGroups = useMemo<DateGroup[]>(() => {
    const byDate: Record<string, Expense[]> = {};
    for (const item of expenses) {
      const d = item.date.slice(0, 10);
      if (!byDate[d]) byDate[d] = [];
      byDate[d].push(item);
    }

    return Object.entries(byDate)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, dateItems]) => ({
        date,
        label: formatDateLabel(date),
        total: dateItems.reduce(
          (s, i) => (i.categoryId?.excludeFromTotals ? s : s + i.amount),
          0,
        ),
        items: dateItems,
      }));
  }, [expenses]);

  const monthTotal = useMemo(
    () => dateGroups.reduce((s, g) => s + g.total, 0),
    [dateGroups],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden"
    >
      <div className="divide-y divide-slate-100/50">
        {dateGroups.map((dg) => (
          <DateSection
            key={dg.date}
            group={dg}
            monthTotal={monthTotal}
            searchText={searchText}
            onEdit={onEdit}
            onDelete={onDelete}
            onAddForDate={onAddForDate}
          />
        ))}
      </div>
    </motion.div>
  );
}
