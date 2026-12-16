import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Pencil, Check, X, PlusCircle, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { Button } from "@/shared/atoms/Button/Button";
import { Input } from "@/shared/atoms/Input/Input";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { formatCAD } from "@/lib/helpers/currency";
import { useBudgetMutation } from "../../hooks/useBudgets";
import type { BudgetPeriod, BudgetStatus } from "../../types/budget.types";
import { BudgetPeriodToggle } from "../molecules/BudgetPeriodToggle";

interface UnbudgetedCategory {
  _id: string;
  name: string;
  emoji: string;
  color: string;
}

interface CategorySnapshotProps {
  budgetStatuses: BudgetStatus[];
  unbudgetedCategories: UnbudgetedCategory[];
  isLoading: boolean;
}

function utilTone(pct: number) {
  if (pct >= 100) return "rose";
  if (pct >= 90) return "rose";
  if (pct >= 75) return "amber";
  return "emerald";
}

const toneStyles = {
  emerald: {
    bar: "from-emerald-400 to-emerald-500",
    text: "text-emerald-700",
    glow: "shadow-emerald-500/20",
    border: "border-emerald-200",
  },
  amber: {
    bar: "from-amber-400 to-amber-500",
    text: "text-amber-700",
    glow: "shadow-amber-500/20",
    border: "border-amber-200",
  },
  rose: {
    bar: "from-rose-400 to-rose-500",
    text: "text-rose-700",
    glow: "shadow-rose-500/20",
    border: "border-rose-200",
  },
} as const;

/**
 * Grid of category progress cards. Each card animates its progress bar
 * with a spring on mount, lifts on hover, and supports inline edit.
 */
export function CategorySnapshot({
  budgetStatuses,
  unbudgetedCategories,
  isLoading,
}: CategorySnapshotProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-2xl" />
        ))}
      </div>
    );
  }

  const isEmpty =
    budgetStatuses.length === 0 && unbudgetedCategories.length === 0;
  if (isEmpty) {
    return (
      <EmptyState
        title="No categories yet"
        description="Create categories first, then set permanent spending limits for each."
        icon="🎯"
      />
    );
  }

  return (
    <motion.div
      variants={{
        show: { transition: { staggerChildren: 0.04 } },
      }}
      initial="hidden"
      animate="show"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      {budgetStatuses.map((bs) => (
        <BudgetedCard key={bs._id} status={bs} />
      ))}
      {unbudgetedCategories.map((cat) => (
        <UnbudgetedCard key={cat._id} category={cat} />
      ))}
    </motion.div>
  );
}

// ─── Budgeted card ──────────────────────────────────────────────────────────
function BudgetedCard({ status }: { status: BudgetStatus }) {
  const { upsertMutation, deleteMutation } = useBudgetMutation();
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(String(status.budgetAmount));
  const [period, setPeriod] = useState<BudgetPeriod>(status.period);
  const yearly = status.period === "yearly";
  const year = status.month.slice(0, 4);

  const tone = utilTone(status.utilizationPct);
  const styles = toneStyles[tone];
  const remaining = status.budgetAmount - status.actual;
  const widthPct = Math.min(100, Math.max(0, status.utilizationPct));

  const handleSave = async () => {
    const amount = parseFloat(value);
    if (isNaN(amount) || amount < 0) {
      toast.error("Enter a valid amount");
      return;
    }
    try {
      await upsertMutation.mutateAsync({
        categoryId: status.categoryId._id,
        budgetAmount: amount,
        period,
      });
      toast.success("Budget updated");
      setIsEditing(false);
    } catch {
      toast.error("Failed to update budget");
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Remove budget for ${status.categoryId.name}?`)) return;
    try {
      await deleteMutation.mutateAsync(status._id);
      toast.success("Budget removed");
    } catch {
      toast.error("Failed to remove");
    }
  };

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 10 },
        show: { opacity: 1, y: 0 },
      }}
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className={`relative flex flex-col gap-3 overflow-hidden rounded-2xl border bg-white p-4 shadow-sm ${styles.border}`}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg"
            style={{
              background: `${status.categoryId.color}22`,
            }}
            aria-hidden
          >
            {status.categoryId.emoji}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">
              {status.categoryId.name}
            </p>
            <p
              className={`flex items-center gap-1.5 text-[11px] font-medium ${styles.text}`}
            >
              {Math.round(status.utilizationPct)}% used
              {yearly && (
                <span className="rounded-full bg-indigo-50 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-indigo-600">
                  Yearly
                </span>
              )}
            </p>
          </div>
        </div>
        {!isEditing && (
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label={`Edit budget for ${status.categoryId.name}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
              aria-label={`Delete budget for ${status.categoryId.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </header>

      <AnimatePresence mode="wait" initial={false}>
        {isEditing ? (
          <motion.div
            key="edit"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="flex flex-col gap-2"
          >
            <BudgetPeriodToggle
              value={period}
              onChange={setPeriod}
              label={`Budget period for ${status.categoryId.name}`}
            />
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min="0"
                step="1"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="flex-1"
                placeholder={
                  period === "yearly"
                    ? "Limit per year ($)"
                    : "Limit per month ($)"
                }
                aria-label={`${period === "yearly" ? "Yearly" : "Monthly"} limit for ${status.categoryId.name}`}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSave}
                loading={upsertMutation.isPending}
              >
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsEditing(false);
                  setValue(String(status.budgetAmount));
                  setPeriod(status.period);
                }}
              >
                <X className="h-3.5 w-3.5 text-rose-500" />
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-baseline justify-between gap-2"
          >
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                {yearly ? `Spent in ${year} / Limit` : "Spent / Limit"}
              </p>
              <p className="text-sm font-medium tabular-nums text-slate-700">
                <span className={styles.text}>{formatCAD(status.actual)}</span>
                <span className="text-slate-400">
                  {" "}
                  / {formatCAD(status.budgetAmount)}
                </span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                {remaining >= 0 ? "Remaining" : "Over"}
              </p>
              <p
                className={`text-sm font-semibold tabular-nums ${
                  remaining >= 0 ? "text-slate-700" : "text-rose-600"
                }`}
              >
                {formatCAD(Math.abs(remaining))}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {yearly && !isEditing && (
        <p className="-mt-1 text-[11px] text-slate-500">
          <span className="font-medium tabular-nums text-slate-700">
            {formatCAD(status.monthActual)}
          </span>{" "}
          this month · the limit covers Jan–Dec {year}
        </p>
      )}

      {/* Animated progress bar */}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${widthPct}%` }}
          transition={{
            type: "spring",
            stiffness: 110,
            damping: 18,
            delay: 0.1,
          }}
          className={`h-full rounded-full bg-gradient-to-r ${styles.bar} ${styles.glow} shadow-md`}
          role="progressbar"
          aria-valuenow={Math.round(status.utilizationPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${status.categoryId.name} budget usage`}
        />
      </div>
    </motion.article>
  );
}

// ─── Unbudgeted card ────────────────────────────────────────────────────────
function UnbudgetedCard({ category }: { category: UnbudgetedCategory }) {
  const { upsertMutation } = useBudgetMutation();
  const [isOpen, setIsOpen] = useState(false);
  const [value, setValue] = useState("");
  const [period, setPeriod] = useState<BudgetPeriod>("monthly");

  const handleSave = async () => {
    const amount = parseFloat(value);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    try {
      await upsertMutation.mutateAsync({
        categoryId: category._id,
        budgetAmount: amount,
        period,
      });
      toast.success(
        `${period === "yearly" ? "Yearly" : "Monthly"} budget set for ${category.name}`,
      );
      setIsOpen(false);
      setValue("");
      setPeriod("monthly");
    } catch {
      toast.error("Failed to set budget");
    }
  };

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 10 },
        show: { opacity: 1, y: 0 },
      }}
      whileHover={{ y: -2 }}
      className="flex flex-col gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4"
    >
      <div className="flex items-center gap-2.5">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-lg text-lg opacity-80"
          style={{ background: `${category.color}1a` }}
          aria-hidden
        >
          {category.emoji}
        </span>
        <p className="text-sm font-medium text-slate-700">{category.name}</p>
      </div>
      {isOpen ? (
        <div className="flex flex-col gap-2">
          <BudgetPeriodToggle
            value={period}
            onChange={setPeriod}
            label={`Budget period for ${category.name}`}
          />
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min="0"
              placeholder={
                period === "yearly"
                  ? "Limit per year ($)"
                  : "Limit per month ($)"
              }
              aria-label={`${period === "yearly" ? "Yearly" : "Monthly"} limit for ${category.name}`}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="flex-1"
              autoFocus
            />
            <Button
              size="sm"
              onClick={handleSave}
              loading={upsertMutation.isPending}
            >
              Set
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
              aria-label="Cancel"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 self-start rounded-md text-xs font-medium text-indigo-600 hover:text-indigo-700"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          Set a budget
        </button>
      )}
    </motion.article>
  );
}
