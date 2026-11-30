import { useState, useMemo } from "react";
import { Plus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { formatCAD } from "@/lib/helpers/currency";
import { ExpenseTable } from "./ExpenseTable";
import { IncomeBlock } from "./IncomeBlock";
import type { Expense } from "../../types/expense.types";
import type { Income } from "@/features/income/types/income.types";

export type TransactionView = "all" | "income" | "expense" | "journal";

interface DateGroup {
  date: string;
  label: string;
  expenseTotal: number;
  incomeTotal: number;
  expenses: Expense[];
  income: Income[];
}

interface TransactionMonthGroupProps {
  expenses: Expense[];
  income: Income[];
  view: TransactionView;
  searchText?: string;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onEditIncome: (income: Income) => void;
  onDeleteIncome: (id: string) => void;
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
  view,
  searchText,
  onEditExpense,
  onDeleteExpense,
  onEditIncome,
  onDeleteIncome,
  onAddForDate,
}: {
  group: DateGroup;
  view: TransactionView;
  searchText?: string;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onEditIncome: (income: Income) => void;
  onDeleteIncome: (id: string) => void;
  onAddForDate: (date: string) => void;
}) {
  const [open, setOpen] = useState(true);

  const showIncome = view !== "expense" && group.income.length > 0;
  const showExpense = view !== "income" && group.expenses.length > 0;
  const showSeparator = showIncome && showExpense;

  return (
    <div>
      {/* Date group header */}
      <div className="bg-slate-50/60 border-y border-slate-100/80 group/date">
        <div
          className="flex items-center px-4 py-2 cursor-pointer"
          onClick={() => setOpen((o) => !o)}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddForDate(group.date);
            }}
            className="text-xs font-bold text-slate-700 hover:text-indigo-600 transition-colors mr-2"
          >
            {group.label}
          </button>

          <div className="flex items-center gap-2 flex-1 min-w-0">
            {view !== "expense" && group.incomeTotal > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.5 rounded-full tabular-nums">
                <span className="text-[9px]">↑</span>
                {formatCAD(group.incomeTotal)}
              </span>
            )}
            {view !== "income" && group.expenseTotal > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-700 bg-rose-100/70 px-1.5 py-0.5 rounded-full tabular-nums">
                <span className="text-[9px]">↓</span>
                {formatCAD(group.expenseTotal)}
              </span>
            )}
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddForDate(group.date);
            }}
            title={`Add on ${group.label}`}
            className="h-6 w-6 rounded-full bg-indigo-50 text-indigo-400 flex items-center justify-center
                       opacity-40 group-hover/date:opacity-100 hover:bg-indigo-100 hover:text-indigo-600
                       transition-all duration-150 shrink-0"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Rows */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            {showIncome && (
              <IncomeBlock
                income={group.income}
                onEdit={onEditIncome}
                onDelete={onDeleteIncome}
              />
            )}
            {showSeparator && (
              <div className="h-px bg-gradient-to-r from-transparent via-slate-200/80 to-transparent" />
            )}
            {showExpense && (
              <ExpenseTable
                expenses={group.expenses}
                onEdit={onEditExpense}
                onDelete={onDeleteExpense}
                searchText={searchText}
                showDate={false}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TransactionMonthGroup({
  expenses,
  income,
  view,
  searchText,
  onEditExpense,
  onDeleteExpense,
  onEditIncome,
  onDeleteIncome,
  onAddForDate,
}: TransactionMonthGroupProps) {
  const dateGroups = useMemo<DateGroup[]>(() => {
    const byDate: Record<
      string,
      { expenses: Expense[]; income: Income[] }
    > = {};

    if (view !== "income") {
      for (const e of expenses) {
        const d = e.date.slice(0, 10);
        if (!byDate[d]) byDate[d] = { expenses: [], income: [] };
        byDate[d].expenses.push(e);
      }
    }
    if (view !== "expense") {
      for (const i of income) {
        const d = i.date.slice(0, 10);
        if (!byDate[d]) byDate[d] = { expenses: [], income: [] };
        byDate[d].income.push(i);
      }
    }

    return Object.entries(byDate)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, items]) => ({
        date,
        label: formatDateLabel(date),
        expenseTotal: items.expenses.reduce(
          (s, i) => (i.categoryId?.excludeFromTotals ? s : s + i.amount),
          0,
        ),
        incomeTotal: items.income.reduce((s, i) => s + i.amount, 0),
        expenses: items.expenses,
        income: items.income,
      }));
  }, [expenses, income, view]);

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
            view={view}
            searchText={searchText}
            onEditExpense={onEditExpense}
            onDeleteExpense={onDeleteExpense}
            onEditIncome={onEditIncome}
            onDeleteIncome={onDeleteIncome}
            onAddForDate={onAddForDate}
          />
        ))}
      </div>
    </motion.div>
  );
}
