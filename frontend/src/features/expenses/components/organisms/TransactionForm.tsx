import { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { RepeatIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { CategoryPicker } from "@/shared/molecules/CategoryPicker/CategoryPicker";
import { AccountPicker } from "./AccountPicker";
import { OWNERS, INCOME_TYPES } from "@/lib/constants/enums";
import type { Owner, IncomeType } from "@/lib/constants/enums";
import { useExpensesMutation } from "../../hooks/useExpenses";
import {
  useIncomeMutation,
  useIncomeSources,
} from "@/features/income/hooks/useIncome";
import type { Expense, CreateExpenseDto } from "../../types/expense.types";
import { accountIdOf } from "@/features/expenses/types/account.types";
import type {
  Income,
  CreateIncomeDto,
} from "@/features/income/types/income.types";

export type TransactionKind = "income" | "expense";

interface TransactionFormProps {
  open: boolean;
  onClose: () => void;
  expense?: Expense | null;
  income?: Income | null;
  initialKind?: TransactionKind;
  initialDate?: string;
  noteSuggestions?: string[];
}

const RECURRING_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

const defaultExpense = {
  amount: "",
  owner: "Dishant" as Owner,
  categoryId: "",
  subcategory: "",
  date: new Date().toISOString().slice(0, 10),
  notes: "",
  isRecurring: false,
  recurringDay: 1,
  accountId: null as string | null,
};

const defaultIncome = {
  amount: "",
  owner: "Dishant" as Owner,
  type: "salary" as IncomeType,
  source: "",
  date: new Date().toISOString().slice(0, 10),
  notes: "",
  accountId: null as string | null,
};

// ─── Notes Autocomplete ────────────────────────────────────────────────────────
function NotesAutocomplete({
  value,
  onChange,
  suggestions,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  suggestions: string[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = suggestions
    .filter(
      (s) =>
        s.toLowerCase().includes(value.toLowerCase()) &&
        s.toLowerCase() !== value.toLowerCase(),
    )
    .slice(0, 6);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        Notes <span className="text-slate-400 font-normal">(optional)</span>
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder ?? "Add a note"}
        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white placeholder-slate-400 transition"
        autoComplete="off"
      />

      <AnimatePresence>
        {open && filtered.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.13 }}
            className="absolute z-50 w-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
          >
            <li className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              Previous notes
            </li>
            {filtered.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange(suggestion);
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors truncate"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Recurring Settings ────────────────────────────────────────────────────────
function RecurringSettings({
  isRecurring,
  recurringDay,
  onToggle,
  onDayChange,
}: {
  isRecurring: boolean;
  recurringDay: number;
  onToggle: () => void;
  onDayChange: (day: number) => void;
}) {
  const ordinal = (n: number) => {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
  };

  return (
    <div
      className={[
        "rounded-xl border transition-all duration-200",
        isRecurring
          ? "border-indigo-200 bg-indigo-50/60"
          : "border-slate-200 bg-slate-50/50",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3"
      >
        <div className="flex items-center gap-2.5">
          <div
            className={[
              "h-8 w-8 rounded-lg flex items-center justify-center transition-colors",
              isRecurring
                ? "bg-indigo-100 text-indigo-600"
                : "bg-slate-100 text-slate-400",
            ].join(" ")}
          >
            <RepeatIcon className="h-4 w-4" />
          </div>
          <div className="text-left">
            <p
              className={[
                "text-sm font-semibold transition-colors",
                isRecurring ? "text-indigo-700" : "text-slate-700",
              ].join(" ")}
            >
              Recurring expense
            </p>
            <p className="text-[11px] text-slate-400">
              {isRecurring
                ? `Repeats every month on the ${ordinal(recurringDay)}`
                : "Auto-repeat this expense monthly"}
            </p>
          </div>
        </div>

        <div
          className={[
            "relative h-6 w-11 rounded-full transition-colors duration-200 shrink-0",
            isRecurring ? "bg-indigo-500" : "bg-slate-200",
          ].join(" ")}
        >
          <motion.div
            animate={{ x: isRecurring ? 20 : 2 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm"
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {isRecurring && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 border-t border-indigo-100/80">
              <p className="text-[11px] font-medium text-indigo-600/70 uppercase tracking-wider mt-3 mb-2">
                Day of month
              </p>
              <div className="grid grid-cols-7 gap-1">
                {RECURRING_DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => onDayChange(day)}
                    className={[
                      "h-8 rounded-lg text-xs font-semibold transition-all",
                      recurringDay === day
                        ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200"
                        : "bg-white text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200",
                    ].join(" ")}
                  >
                    {day}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                This expense will appear as a template. Post it each month from
                the Recurring section.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Kind Toggle ───────────────────────────────────────────────────────────────
function KindToggle({
  kind,
  onChange,
  locked,
}: {
  kind: TransactionKind;
  onChange: (k: TransactionKind) => void;
  locked: boolean;
}) {
  return (
    <div
      className={[
        "relative grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100/80 border border-slate-200/80",
        locked ? "opacity-70 pointer-events-none" : "",
      ].join(" ")}
    >
      {(["expense", "income"] as TransactionKind[]).map((k) => {
        const active = kind === k;
        const isIncome = k === "income";
        return (
          <button
            key={k}
            type="button"
            onClick={() => onChange(k)}
            className="relative z-10 flex items-center justify-center gap-1.5 py-2 text-sm font-semibold transition-colors"
          >
            {active && (
              <motion.div
                layoutId="kind-toggle-bg"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
                className={[
                  "absolute inset-0 rounded-lg shadow-sm",
                  isIncome
                    ? "bg-gradient-to-br from-emerald-500 to-emerald-600"
                    : "bg-gradient-to-br from-rose-500 to-rose-600",
                ].join(" ")}
              />
            )}
            <span
              className={[
                "relative z-10 flex items-center gap-1.5",
                active ? "text-white" : "text-slate-500",
              ].join(" ")}
            >
              <span>{isIncome ? "↑" : "↓"}</span>
              {isIncome ? "Income" : "Expense"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ─── Main Form ─────────────────────────────────────────────────────────────────
export function TransactionForm({
  open,
  onClose,
  expense,
  income,
  initialKind = "expense",
  initialDate,
  noteSuggestions = [],
}: TransactionFormProps) {
  const editingExpense = expense ?? null;
  const editingIncome = income ?? null;
  const isEditing = Boolean(editingExpense || editingIncome);
  const lockedKind: TransactionKind | null = editingIncome
    ? "income"
    : editingExpense
      ? "expense"
      : null;

  const [kind, setKind] = useState<TransactionKind>(
    lockedKind ?? initialKind,
  );

  const expenseMut = useExpensesMutation();
  const incomeMut = useIncomeMutation();
  const { data: sourceSuggestions = [] } = useIncomeSources();

  const [expForm, setExpForm] = useState(defaultExpense);
  const [incForm, setIncForm] = useState(defaultIncome);
  const [submitted, setSubmitted] = useState(false);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const incDateInputRef = useRef<HTMLInputElement>(null);

  // Reset on open/edit target change
  useEffect(() => {
    if (!open) return;
    setSubmitted(false);

    if (editingExpense) {
      setKind("expense");
      setExpForm({
        amount: String(editingExpense.amount),
        owner: editingExpense.owner,
        categoryId: editingExpense.categoryId?._id ?? "",
        subcategory: editingExpense.subcategory ?? "",
        date: editingExpense.date.slice(0, 10),
        notes: editingExpense.notes ?? "",
        isRecurring: editingExpense.isRecurring ?? false,
        recurringDay: editingExpense.recurringDay ?? 1,
        accountId: accountIdOf(editingExpense.accountId),
      });
    } else if (editingIncome) {
      setKind("income");
      setIncForm({
        amount: String(editingIncome.amount),
        owner: editingIncome.owner,
        type: editingIncome.type,
        source: editingIncome.source,
        date: editingIncome.date.slice(0, 10),
        notes: editingIncome.notes ?? "",
        accountId: accountIdOf(editingIncome.accountId),
      });
    } else {
      setKind(initialKind);
      const date = initialDate ?? new Date().toISOString().slice(0, 10);
      setExpForm({ ...defaultExpense, date });
      setIncForm({ ...defaultIncome, date });
    }
  }, [open, editingExpense, editingIncome, initialDate, initialKind]);

  const isPending =
    expenseMut.createMutation.isPending ||
    expenseMut.updateMutation.isPending ||
    incomeMut.createMutation.isPending ||
    incomeMut.updateMutation.isPending;

  const handleSubmitExpense = async (
    e: React.SyntheticEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    if (!expForm.amount || !expForm.categoryId || !expForm.date) {
      setSubmitted(true);
      toast.error("Please fill in all required fields.");
      return;
    }

    const dto: CreateExpenseDto = {
      amount: parseFloat(expForm.amount),
      owner: expForm.owner,
      categoryId: expForm.categoryId,
      subcategory: expForm.subcategory || undefined,
      date: expForm.date,
      notes: expForm.notes,
      month: expForm.date.slice(0, 7),
      isRecurring: expForm.isRecurring,
      recurringDay: expForm.isRecurring ? expForm.recurringDay : undefined,
      accountId: expForm.accountId ?? null,
    };

    try {
      if (editingExpense) {
        await expenseMut.updateMutation.mutateAsync({
          id: editingExpense._id,
          dto,
        });
        toast.success("Expense updated successfully.");
      } else {
        await expenseMut.createMutation.mutateAsync(dto);
        toast.success(
          expForm.isRecurring
            ? "Recurring expense saved! Post it each month from the Recurring section."
            : "Expense added successfully.",
        );
      }
      onClose();
    } catch {
      toast.error("Failed to save expense. Please try again.");
    }
  };

  const handleSubmitIncome = async (
    e: React.SyntheticEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    if (!incForm.amount || !incForm.source || !incForm.date) {
      setSubmitted(true);
      toast.error("Please fill in all required fields.");
      return;
    }

    const dto: CreateIncomeDto = {
      amount: parseFloat(incForm.amount),
      owner: incForm.owner,
      type: incForm.type,
      source: incForm.source,
      date: incForm.date,
      notes: incForm.notes,
      month: incForm.date.slice(0, 7),
      accountId: incForm.accountId || null,
    };

    try {
      if (editingIncome) {
        await incomeMut.updateMutation.mutateAsync({
          id: editingIncome._id,
          dto,
        });
        toast.success("Income updated successfully.");
      } else {
        await incomeMut.createMutation.mutateAsync(dto);
        toast.success("Income added successfully.");
      }
      onClose();
    } catch {
      toast.error("Failed to save income. Please try again.");
    }
  };

  const ownerOptions = OWNERS.map((o) => ({ value: o, label: o }));
  const typeOptions = INCOME_TYPES.map((t) => ({
    value: t,
    label: t.charAt(0).toUpperCase() + t.slice(1),
  }));

  const titlePrefix = isEditing ? "Edit" : "Add";
  const title = `${titlePrefix} ${kind === "income" ? "Income" : "Expense"}`;

  const submitButtonLabel = (() => {
    if (isEditing) return "Save Changes";
    if (kind === "income") return "Add Income";
    return expForm.isRecurring ? "Save as Recurring" : "Add Expense";
  })();

  const formId = kind === "income" ? "income-form" : "expense-form";

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={isPending}>
            {submitButtonLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Kind toggle */}
        <KindToggle
          kind={kind}
          onChange={setKind}
          locked={Boolean(lockedKind)}
        />

        <AnimatePresence mode="wait" initial={false}>
          {kind === "expense" ? (
            <motion.form
              key="expense"
              id="expense-form"
              onSubmit={handleSubmitExpense}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col gap-4"
            >
              <Input
                label="Amount (CAD)"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={expForm.amount}
                onChange={(e) =>
                  setExpForm((f) => ({ ...f, amount: e.target.value }))
                }
                required
              />

              <Select
                label="Owner"
                options={ownerOptions}
                value={expForm.owner}
                onChange={(e) =>
                  setExpForm((f) => ({ ...f, owner: e.target.value as Owner }))
                }
              />

              <CategoryPicker
                selectedCategoryId={expForm.categoryId}
                selectedSubcategory={expForm.subcategory}
                onSelect={(categoryId, subcategory) => {
                  setExpForm((f) => ({ ...f, categoryId, subcategory }));
                  setSubmitted(false);
                }}
                required
                error={
                  submitted && !expForm.categoryId
                    ? "Please select a category"
                    : undefined
                }
              />

              <Input
                ref={dateInputRef}
                label="Date"
                type="date"
                value={expForm.date}
                onChange={(e) =>
                  setExpForm((f) => ({ ...f, date: e.target.value }))
                }
                onClick={() => dateInputRef.current?.showPicker()}
                required
              />

              <AccountPicker
                selectedAccountId={expForm.accountId}
                onChange={(accountId) =>
                  setExpForm((f) => ({ ...f, accountId }))
                }
              />

              <NotesAutocomplete
                value={expForm.notes}
                onChange={(notes) => setExpForm((f) => ({ ...f, notes }))}
                suggestions={noteSuggestions}
                placeholder="e.g. Grocery run at Costco"
              />

              <RecurringSettings
                isRecurring={expForm.isRecurring}
                recurringDay={expForm.recurringDay}
                onToggle={() =>
                  setExpForm((f) => ({ ...f, isRecurring: !f.isRecurring }))
                }
                onDayChange={(recurringDay) =>
                  setExpForm((f) => ({ ...f, recurringDay }))
                }
              />
            </motion.form>
          ) : (
            <motion.form
              key="income"
              id="income-form"
              onSubmit={handleSubmitIncome}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col gap-4"
            >
              <Input
                label="Amount (CAD)"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={incForm.amount}
                onChange={(e) =>
                  setIncForm((f) => ({ ...f, amount: e.target.value }))
                }
                required
              />

              <Select
                label="Owner"
                options={ownerOptions}
                value={incForm.owner}
                onChange={(e) =>
                  setIncForm((f) => ({ ...f, owner: e.target.value as Owner }))
                }
              />

              <Select
                label="Type"
                options={typeOptions}
                value={incForm.type}
                onChange={(e) =>
                  setIncForm((f) => ({
                    ...f,
                    type: e.target.value as IncomeType,
                  }))
                }
              />

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Source <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={incForm.source}
                  onChange={(e) =>
                    setIncForm((f) => ({ ...f, source: e.target.value }))
                  }
                  placeholder="e.g. TD Bank Payroll"
                  list="income-sources-list"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white placeholder-slate-400 transition"
                  required
                />
                <datalist id="income-sources-list">
                  {sourceSuggestions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>

              <Input
                ref={incDateInputRef}
                label="Date"
                type="date"
                value={incForm.date}
                onChange={(e) =>
                  setIncForm((f) => ({ ...f, date: e.target.value }))
                }
                onClick={() => incDateInputRef.current?.showPicker()}
                required
              />

              <AccountPicker
                selectedAccountId={incForm.accountId}
                onChange={(accountId) =>
                  setIncForm((f) => ({ ...f, accountId }))
                }
              />

              <NotesAutocomplete
                value={incForm.notes}
                onChange={(notes) => setIncForm((f) => ({ ...f, notes }))}
                suggestions={[]}
                placeholder="Any additional notes"
              />
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  );
}
