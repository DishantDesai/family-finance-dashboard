import { useMemo } from "react";
import { Pencil, Trash2, Plus } from "lucide-react";
import { motion } from "framer-motion";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { formatCAD } from "@/lib/helpers/currency";
import type { Expense } from "../../types/expense.types";
import type { Income } from "@/features/income/types/income.types";

interface FeedEntry {
  kind: "expense" | "income";
  date: string;
  data: Expense | Income;
}

interface DayGroup {
  date: string;
  label: string;
  entries: FeedEntry[];
  net: number;
  count: number;
  commentary: string | null;
}

/**
 * Deterministic "biggest expense today" callout — no AI, just a threshold
 * against the typical expense size in the currently-loaded dataset. Only
 * fires when a day actually has a standout expense, so most days stay
 * quiet rather than forcing commentary onto every group.
 */
function buildDayCommentary(entries: FeedEntry[], avgExpenseAmount: number): string | null {
  if (avgExpenseAmount <= 0) return null;

  const expenseEntries = entries.filter(
    (e): e is FeedEntry & { data: Expense } => e.kind === "expense",
  );
  if (expenseEntries.length === 0) return null;

  const biggest = expenseEntries.reduce((max, e) => (e.data.amount > max.data.amount ? e : max));
  const amount = biggest.data.amount;

  // Needs to clear both a relative bar (well above typical) and an absolute
  // floor (avoids flagging "3x typical" on a $6 coffee).
  if (amount < avgExpenseAmount * 1.75 || amount < 50) return null;

  const categoryName = biggest.data.categoryId?.name ?? "something";
  const multiple = (amount / avgExpenseAmount).toFixed(1);
  return `💥 Biggest expense today: ${formatCAD(amount)} on ${categoryName} — about ${multiple}× your typical expense.`;
}

interface TransactionFeedProps {
  expenses: Expense[];
  income: Income[];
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
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function matchesSearch(entry: FeedEntry, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  if (entry.kind === "expense") {
    const e = entry.data as Expense;
    return Boolean(
      e.notes?.toLowerCase().includes(q) ||
        e.categoryId?.name?.toLowerCase().includes(q) ||
        e.subcategory?.toLowerCase().includes(q),
    );
  }
  const i = entry.data as Income;
  return Boolean(i.notes?.toLowerCase().includes(q) || i.source?.toLowerCase().includes(q));
}

/**
 * Magazine/journal-style alternative to the table view — a chronological
 * story feed instead of rows. Purely presentational: same underlying data,
 * same edit/delete affordances, no new fetch logic. Kept as a sibling to
 * TransactionMonthGroup rather than a branch inside it, so the existing
 * table view is untouched.
 */
export function TransactionFeed({
  expenses,
  income,
  searchText = "",
  onEditExpense,
  onDeleteExpense,
  onEditIncome,
  onDeleteIncome,
  onAddForDate,
}: TransactionFeedProps) {
  // Baseline for "is this expense unusually big" — typical (non-excluded)
  // expense size across the currently-loaded dataset, not just one day.
  const avgExpenseAmount = useMemo(() => {
    const counted = expenses.filter((e) => !e.categoryId?.excludeFromTotals);
    if (counted.length === 0) return 0;
    return counted.reduce((sum, e) => sum + e.amount, 0) / counted.length;
  }, [expenses]);

  const dayGroups = useMemo<DayGroup[]>(() => {
    const byDate: Record<string, FeedEntry[]> = {};

    for (const e of expenses) {
      const d = e.date.slice(0, 10);
      (byDate[d] ??= []).push({ kind: "expense", date: d, data: e });
    }
    for (const i of income) {
      const d = i.date.slice(0, 10);
      (byDate[d] ??= []).push({ kind: "income", date: d, data: i });
    }

    return Object.entries(byDate)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, entries]) => {
        const filtered = entries.filter((e) => matchesSearch(e, searchText));
        const net = filtered.reduce((sum, entry) => {
          if (entry.kind === "income") return sum + entry.data.amount;
          const e = entry.data as Expense;
          return e.categoryId?.excludeFromTotals ? sum : sum - e.amount;
        }, 0);
        return {
          date,
          label: formatDateLabel(date),
          entries: filtered,
          net,
          count: filtered.length,
          commentary: buildDayCommentary(filtered, avgExpenseAmount),
        };
      })
      .filter((group) => group.entries.length > 0);
  }, [expenses, income, searchText, avgExpenseAmount]);

  if (dayGroups.length === 0) {
    return (
      <EmptyState
        title="Nothing to show"
        description="Try adjusting your filters or add a new transaction."
        icon="📓"
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {dayGroups.map((group) => (
        <DayJournalSection
          key={group.date}
          group={group}
          onEditExpense={onEditExpense}
          onDeleteExpense={onDeleteExpense}
          onEditIncome={onEditIncome}
          onDeleteIncome={onDeleteIncome}
          onAddForDate={onAddForDate}
        />
      ))}
    </div>
  );
}

function DayJournalSection({
  group,
  onEditExpense,
  onDeleteExpense,
  onEditIncome,
  onDeleteIncome,
  onAddForDate,
}: {
  group: DayGroup;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onEditIncome: (income: Income) => void;
  onDeleteIncome: (id: string) => void;
  onAddForDate: (date: string) => void;
}) {
  return (
    <section className="group/day">
      <div className="flex items-baseline justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold text-slate-800">{group.label}</h3>
          <button
            onClick={() => onAddForDate(group.date)}
            title={`Add on ${group.label}`}
            className="h-5 w-5 rounded-full bg-indigo-50 text-indigo-400 flex items-center justify-center
                       opacity-0 group-hover/day:opacity-100 hover:bg-indigo-100 hover:text-indigo-600
                       transition-all duration-150 shrink-0"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
        <p className="text-xs text-slate-400">
          {group.count} {group.count === 1 ? "entry" : "entries"} ·{" "}
          <span
            className={group.net >= 0 ? "text-emerald-600 font-semibold" : "text-rose-600 font-semibold"}
          >
            {group.net >= 0 ? "+" : ""}
            {formatCAD(group.net)}
          </span>{" "}
          net
        </p>
      </div>

      {group.commentary && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200/70 text-xs font-medium text-amber-800">
          {group.commentary}
        </div>
      )}

      <div className="relative flex flex-col gap-3 pl-6">
        {/* Timeline spine */}
        <div className="absolute left-[7px] top-2 bottom-2 w-px bg-slate-200" />

        {group.entries.map((entry, i) =>
          entry.kind === "expense" ? (
            <ExpenseJournalCard
              key={`e-${entry.data._id}`}
              expense={entry.data as Expense}
              index={i}
              onEdit={onEditExpense}
              onDelete={onDeleteExpense}
            />
          ) : (
            <IncomeJournalCard
              key={`i-${entry.data._id}`}
              income={entry.data as Income}
              index={i}
              onEdit={onEditIncome}
              onDelete={onDeleteIncome}
            />
          ),
        )}
      </div>
    </section>
  );
}

function TimelineDot({ color }: { color: string }) {
  return (
    <span
      className="absolute -left-[19px] top-5 h-2.5 w-2.5 rounded-full ring-4 ring-white"
      style={{ backgroundColor: color }}
    />
  );
}

function ExpenseJournalCard({
  expense,
  index,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  index: number;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
}) {
  const color = expense.categoryId?.color ?? "#94a3b8";
  const emoji = expense.categoryId?.emoji ?? "💸";
  const categoryName = expense.categoryId?.name ?? "Uncategorized";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      className="group/card relative rounded-2xl border border-slate-200/80 bg-white p-4 hover:shadow-md hover:shadow-slate-200/50 transition-shadow"
    >
      <TimelineDot color={color} />
      <div className="flex items-start gap-3">
        <div
          className="h-11 w-11 rounded-xl flex items-center justify-center text-xl shrink-0"
          style={{ background: `linear-gradient(135deg, ${color}18, ${color}38)` }}
        >
          {emoji}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-slate-800">{categoryName}</span>
            {expense.subcategory && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                {expense.subcategory}
              </span>
            )}
          </div>
          {expense.notes && (
            <p className="text-sm text-slate-500 italic mt-1 leading-snug">"{expense.notes}"</p>
          )}
          <div className="flex items-center gap-2 mt-2">
            <Avatar name={expense.owner} size="sm" />
            {expense.accountId && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                style={{ backgroundColor: (expense.accountId as { color: string }).color }}
              >
                {(expense.accountId as { emoji: string }).emoji}{" "}
                {(expense.accountId as { name: string }).name}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <span className="text-lg font-bold tabular-nums text-slate-800">
            {formatCAD(expense.amount)}
          </span>
          <div className="flex items-center gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity">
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
      </div>
    </motion.div>
  );
}

function IncomeJournalCard({
  income,
  index,
  onEdit,
  onDelete,
}: {
  income: Income;
  index: number;
  onEdit: (income: Income) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.2 }}
      className="group/card relative rounded-2xl border border-emerald-200/70 bg-emerald-50/30 p-4 hover:shadow-md hover:shadow-emerald-200/40 transition-shadow"
    >
      <TimelineDot color="#10b981" />
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 rounded-xl flex items-center justify-center text-xl shrink-0 bg-gradient-to-br from-emerald-100 to-emerald-200/80 ring-1 ring-emerald-200/60">
          💰
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-slate-800">{income.source}</span>
            <span className="rounded-full bg-emerald-100/80 px-2 py-0.5 text-[10px] font-medium text-emerald-700 capitalize">
              {income.type}
            </span>
          </div>
          {income.notes && (
            <p className="text-sm text-slate-500 italic mt-1 leading-snug">"{income.notes}"</p>
          )}
          <div className="flex items-center gap-2 mt-2">
            <Avatar name={income.owner} size="sm" />
            {income.accountId && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                style={{ backgroundColor: (income.accountId as { color: string }).color }}
              >
                {(income.accountId as { emoji: string }).emoji}{" "}
                {(income.accountId as { name: string }).name}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <span className="text-lg font-bold tabular-nums text-emerald-600">
            +{formatCAD(income.amount)}
          </span>
          <div className="flex items-center gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity">
            <button
              onClick={() => onEdit(income)}
              aria-label="Edit income"
              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-100/70 transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => onDelete(income._id)}
              aria-label="Delete income"
              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
