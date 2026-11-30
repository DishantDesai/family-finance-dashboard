import { useState } from "react";
import { RepeatIcon, Plus, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { formatCAD } from "@/lib/helpers/currency";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { useExpensesMutation } from "../../hooks/useExpenses";
import type { Expense, CreateExpenseDto } from "../../types/expense.types";
import { BillCountdownRing } from "../atoms/BillCountdownRing";
import toast from "react-hot-toast";

interface RecurringExpensesProps {
  recurringExpenses: Expense[];
  allExpenses: Expense[];
  onEdit: (expense: Expense) => void;
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

function getCurrentMonthLabel() {
  return new Date().toLocaleDateString("en-CA", {
    month: "long",
    year: "numeric",
  });
}

function getCurrentMonthStr() {
  return new Date().toISOString().slice(0, 7);
}

/** Mirrors the same day-of-month → this-month-or-next-month logic already
 * used for `postDate` below, just expressed as a day count instead of a date. */
function getDaysUntilDue(recurringDay: number): number {
  const today = new Date();
  const todayDay = today.getDate();
  if (recurringDay >= todayDay) return recurringDay - todayDay;
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  return daysInMonth - todayDay + recurringDay;
}

function RecurringCard({
  expense,
  onEdit,
  alreadyPostedThisMonth,
}: {
  expense: Expense;
  onEdit: (expense: Expense) => void;
  alreadyPostedThisMonth: boolean;
}) {
  const { createMutation } = useExpensesMutation();
  const [posting, setPosting] = useState(false);

  const color = expense.categoryId?.color ?? "#6366f1";
  const emoji = expense.categoryId?.emoji ?? "💸";
  const categoryName = expense.categoryId?.name ?? "Uncategorized";
  const day = expense.recurringDay ?? 1;
  const currentMonth = getCurrentMonthStr();
  const postDate = `${currentMonth}-${String(day).padStart(2, "0")}`;

  const handlePost = async () => {
    setPosting(true);
    try {
      const dto: CreateExpenseDto = {
        amount: expense.amount,
        owner: expense.owner,
        categoryId: expense.categoryId?._id,
        accountId: expense.accountId?._id ?? null,
        subcategory: expense.subcategory,
        date: postDate,
        notes: expense.notes,
        month: currentMonth,
        isRecurring: false,
      };
      await createMutation.mutateAsync(dto);
      toast.success(`Posted ${categoryName} for ${getCurrentMonthLabel()}`);
    } catch {
      toast.error("Failed to post recurring expense.");
    } finally {
      setPosting(false);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="relative flex-shrink-0 w-52 rounded-2xl border border-slate-200/80 bg-white overflow-hidden hover:shadow-md hover:shadow-slate-200/60 transition-shadow duration-200 group"
    >
      {/* Top color bar */}
      <div className="h-1 w-full" style={{ backgroundColor: color }} />

      <div className="p-4 flex flex-col gap-3 h-full justify-between">
        {/* Category icon + recurring badge */}
        <div className="flex items-start justify-between">
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center text-2xl"
            style={{
              background: `linear-gradient(135deg, ${color}18, ${color}35)`,
            }}
          >
            {emoji}
          </div>
          <div className="flex items-center gap-1.5">
            {!alreadyPostedThisMonth && (
              <BillCountdownRing daysUntilDue={getDaysUntilDue(day)} size={22} />
            )}
            <span className="flex items-center gap-1 text-[10px] font-semibold text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-full">
              <RepeatIcon className="h-2.5 w-2.5" />
              {ordinal(day)}
            </span>
          </div>
        </div>

        {/* Category + notes */}
        <div>
          <p className="text-sm font-bold text-slate-800 leading-tight">
            {categoryName}
          </p>
          {expense.subcategory && (
            <p className="text-[11px] text-slate-400 mt-0.5">
              {expense.subcategory}
            </p>
          )}
          {expense.notes && (
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              {expense.notes}
            </p>
          )}
        </div>

        {/* Amount + owner */}
        <div className="flex items-center justify-between">
          <span className="text-base font-bold tabular-nums text-slate-800">
            {formatCAD(expense.amount)}
          </span>
          <Avatar name={expense.owner} size="sm" />
        </div>

        {/* Post button */}
        {alreadyPostedThisMonth ? (
          <div className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-50 text-emerald-600 text-xs font-semibold">
            <span>✓</span>
            Posted this month
          </div>
        ) : (
          <button
            type="button"
            onClick={handlePost}
            disabled={posting}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {posting ? (
              <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Post for{" "}
            {new Date().toLocaleDateString("en-CA", { month: "short" })}
          </button>
        )}
      </div>

      {/* Edit on hover */}
      <button
        type="button"
        onClick={() => onEdit(expense)}
        className="absolute top-3 right-3 h-6 w-6 rounded-full bg-white border border-slate-200 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm hover:border-indigo-300 hover:text-indigo-600"
        aria-label="Edit recurring expense"
      >
        <ChevronRight className="h-3 w-3 rotate-[-45deg]" />
      </button>
    </motion.div>
  );
}

export function RecurringExpenses({
  recurringExpenses,
  allExpenses,
  onEdit,
}: RecurringExpensesProps) {
  const [expanded, setExpanded] = useState(false);

  if (recurringExpenses.length === 0) return null;

  const currentMonth = getCurrentMonthStr();

  // Detect if a recurring template was already posted this month:
  // look for a non-recurring expense with same categoryId + owner + amount in current month
  function isPostedThisMonth(template: Expense): boolean {
    return allExpenses.some(
      (e) =>
        !e.isRecurring &&
        e.month === currentMonth &&
        e.categoryId?._id === template.categoryId?._id &&
        e.owner === template.owner &&
        e.amount === template.amount,
    );
  }

  return (
    <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/60 to-slate-50/40 overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => setExpanded((o) => !o)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-indigo-50/50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-indigo-100 flex items-center justify-center">
            <RepeatIcon className="h-3.5 w-3.5 text-indigo-600" />
          </div>
          <span className="font-bold text-slate-800 text-[15px]">
            Recurring Expenses
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-600 font-medium">
            {recurringExpenses.length}
          </span>
        </div>
        <motion.div
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <ChevronRight className="h-4 w-4 text-slate-400 rotate-90" />
        </motion.div>
      </button>

      {/* Cards scroll */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 overflow-x-auto">
              <div className="flex gap-3 w-max">
                {recurringExpenses.map((expense) => (
                  <RecurringCard
                    key={expense._id}
                    expense={expense}
                    onEdit={onEdit}
                    alreadyPostedThisMonth={isPostedThisMonth(expense)}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
