import { useState, useMemo } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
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

interface MonthGroup {
  month: string;
  label: string;
  total: number;
  dateGroups: DateGroup[];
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
  const pct = monthTotal > 0 ? Math.min(100, (group.total / monthTotal) * 100) : 0;

  return (
    <div>
      {/* Date group header */}
      <div className="bg-slate-50/60 border-y border-slate-100/80 group/date">
        <div className="flex items-center px-4 py-2">
          {/* Collapse toggle (dot) */}
          <button
            onClick={() => setOpen((o) => !o)}
            className="h-1.5 w-1.5 rounded-full bg-slate-300 shrink-0 hover:bg-slate-400 transition-colors mr-2"
            aria-label={open ? "Collapse" : "Expand"}
          />

          {/* Clickable date label — opens add form */}
          <button
            onClick={() => onAddForDate(group.date)}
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

function MonthSection({
  group,
  defaultOpen,
  idx,
  searchText,
  onEdit,
  onDelete,
  onAddForDate,
}: {
  group: MonthGroup;
  defaultOpen: boolean;
  idx: number;
  searchText?: string;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onAddForDate: (date: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const totalEntries = group.dateGroups.reduce(
    (s, d) => s + d.items.length,
    0,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.06, duration: 0.25, ease: "easeOut" }}
      className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden"
    >
      {/* Month header */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-50/80 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          {open ? (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-400" />
          )}
          <span className="font-bold text-slate-800 text-[15px]">
            {group.label}
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">
            {totalEntries} {totalEntries === 1 ? "entry" : "entries"}
          </span>
        </div>
        <span className="font-bold text-rose-500 text-[15px] tabular-nums">
          {formatCAD(group.total)}
        </span>
      </button>

      {/* Date groups */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden border-t border-slate-100"
          >
            <div className="divide-y divide-slate-100/50">
              {group.dateGroups.map((dg) => (
                <DateSection
                  key={dg.date}
                  group={dg}
                  monthTotal={group.total}
                  searchText={searchText}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onAddForDate={onAddForDate}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function ExpenseMonthGroup({
  expenses,
  searchText,
  onEdit,
  onDelete,
  onAddForDate,
}: ExpenseMonthGroupProps) {
  const groups = useMemo<MonthGroup[]>(() => {
    // Group by month
    const byMonth: Record<string, Expense[]> = {};
    for (const item of expenses) {
      if (!byMonth[item.month]) byMonth[item.month] = [];
      byMonth[item.month].push(item);
    }

    return Object.entries(byMonth)
      .sort(([a], [b]) => b.localeCompare(a)) // newest month first
      .map(([month, items]) => {
        // Group by date within each month
        const byDate: Record<string, Expense[]> = {};
        for (const item of items) {
          const d = item.date.slice(0, 10);
          if (!byDate[d]) byDate[d] = [];
          byDate[d].push(item);
        }

        const dateGroups: DateGroup[] = Object.entries(byDate)
          .sort(([a], [b]) => b.localeCompare(a)) // newest date first
          .map(([date, dateItems]) => ({
            date,
            label: formatDateLabel(date),
            total: dateItems.reduce((s, i) => s + i.amount, 0),
            items: dateItems,
          }));

        return {
          month,
          label: new Date(`${month}-01T12:00:00Z`).toLocaleDateString(
            "en-CA",
            {
              month: "long",
              year: "numeric",
            },
          ),
          total: items.reduce((s, i) => s + i.amount, 0),
          dateGroups,
        };
      });
  }, [expenses]);

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group, idx) => (
        <MonthSection
          key={group.month}
          group={group}
          defaultOpen={idx === 0}
          idx={idx}
          searchText={searchText}
          onEdit={onEdit}
          onDelete={onDelete}
          onAddForDate={onAddForDate}
        />
      ))}
    </div>
  );
}
