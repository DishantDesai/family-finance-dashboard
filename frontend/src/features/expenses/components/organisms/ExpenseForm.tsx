import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { RepeatIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { CategoryPicker } from "@/shared/molecules/CategoryPicker/CategoryPicker";
import { AccountPicker } from "./AccountPicker";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { apiClient } from "@/lib/api/client";
import { OWNERS } from "@/lib/constants/enums";
import type { Owner } from "@/lib/constants/enums";
import { useExpensesMutation } from "../../hooks/useExpenses";
import type { Expense, CreateExpenseDto } from "../../types/expense.types";

interface Category {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  subcategories: { _id: string; name: string; emoji?: string }[];
}

async function fetchCategories(): Promise<Category[]> {
  const res = await apiClient.get<{ data: Category[] }>("/categories");
  return res.data.data;
}

interface ExpenseFormProps {
  open: boolean;
  onClose: () => void;
  expense?: Expense | null;
  initialDate?: string;
  noteSuggestions?: string[];
}

function dateToMonth(dateStr: string): string {
  if (!dateStr) return "";
  return dateStr.slice(0, 7);
}

const RECURRING_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

const defaultForm = {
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
        s.toLowerCase() !== value.toLowerCase()
    )
    .slice(0, 6);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder ?? "e.g. Grocery run at Costco"}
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
    <div className={[
      "rounded-xl border transition-all duration-200",
      isRecurring
        ? "border-indigo-200 bg-indigo-50/60"
        : "border-slate-200 bg-slate-50/50",
    ].join(" ")}>
      {/* Toggle row */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3"
      >
        <div className="flex items-center gap-2.5">
          <div className={[
            "h-8 w-8 rounded-lg flex items-center justify-center transition-colors",
            isRecurring ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-400",
          ].join(" ")}>
            <RepeatIcon className="h-4 w-4" />
          </div>
          <div className="text-left">
            <p className={["text-sm font-semibold transition-colors", isRecurring ? "text-indigo-700" : "text-slate-700"].join(" ")}>
              Recurring expense
            </p>
            <p className="text-[11px] text-slate-400">
              {isRecurring ? `Repeats every month on the ${ordinal(recurringDay)}` : "Auto-repeat this expense monthly"}
            </p>
          </div>
        </div>

        {/* Toggle pill */}
        <div className={[
          "relative h-6 w-11 rounded-full transition-colors duration-200 shrink-0",
          isRecurring ? "bg-indigo-500" : "bg-slate-200",
        ].join(" ")}>
          <motion.div
            animate={{ x: isRecurring ? 20 : 2 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm"
          />
        </div>
      </button>

      {/* Day picker — expanded when recurring */}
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
                This expense will appear as a template. Post it each month from the Recurring section.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main Form ─────────────────────────────────────────────────────────────────
export function ExpenseForm({ open, onClose, expense, initialDate, noteSuggestions = [] }: ExpenseFormProps) {
  const { createMutation, updateMutation } = useExpensesMutation();
  const isEditing = Boolean(expense);

  const [form, setForm] = useState(defaultForm);

  const { data: categories = [] } = useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: fetchCategories,
  });

  useEffect(() => {
    if (expense) {
      setForm({
        amount: String(expense.amount),
        owner: expense.owner,
        categoryId: expense.categoryId?._id ?? "",
        subcategory: expense.subcategory ?? "",
        date: expense.date.slice(0, 10),
        notes: expense.notes ?? "",
        isRecurring: expense.isRecurring ?? false,
        recurringDay: expense.recurringDay ?? 1,
        accountId: (expense.accountId as { _id: string } | null)?._id ?? null,
      });
    } else {
      setForm({ ...defaultForm, date: initialDate ?? defaultForm.date });
    }
  }, [expense, open, initialDate]);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!form.amount || !form.categoryId || !form.date) {
      toast.error("Please fill in all required fields.");
      return;
    }

    const dto: CreateExpenseDto = {
      amount: parseFloat(form.amount),
      owner: form.owner,
      categoryId: form.categoryId,
      subcategory: form.subcategory || undefined,
      date: form.date,
      notes: form.notes,
      month: dateToMonth(form.date),
      isRecurring: form.isRecurring,
      recurringDay: form.isRecurring ? form.recurringDay : undefined,
      accountId: form.accountId ?? null,
    };

    try {
      if (isEditing && expense) {
        await updateMutation.mutateAsync({ id: expense._id, dto });
        toast.success("Expense updated successfully.");
      } else {
        await createMutation.mutateAsync(dto);
        toast.success(
          form.isRecurring
            ? "Recurring expense saved! Post it each month from the Recurring section."
            : "Expense added successfully."
        );
      }
      onClose();
    } catch {
      toast.error("Failed to save expense. Please try again.");
    }
  };

  const ownerOptions = OWNERS.map((o) => ({ value: o, label: o }));
  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Expense" : "Add Expense"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" loading={isPending}>
            {isEditing ? "Save Changes" : form.isRecurring ? "Save as Recurring" : "Add Expense"}
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Amount (CAD)"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={form.amount}
          onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
          required
        />

        <Select
          label="Owner"
          options={ownerOptions}
          value={form.owner}
          onChange={(e) => setForm((f) => ({ ...f, owner: e.target.value as Owner }))}
        />

        <CategoryPicker
          categories={categories}
          selectedCategoryId={form.categoryId}
          selectedSubcategory={form.subcategory}
          onSelect={(categoryId, subcategory) =>
            setForm((f) => ({ ...f, categoryId, subcategory }))
          }
          required
        />

        <Input
          label="Date"
          type="date"
          value={form.date}
          onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
          required
        />

        <AccountPicker
          selectedAccountId={form.accountId}
          onChange={(accountId) => setForm((f) => ({ ...f, accountId }))}
        />

        <NotesAutocomplete
          value={form.notes}
          onChange={(notes) => setForm((f) => ({ ...f, notes }))}
          suggestions={noteSuggestions}
          placeholder="e.g. Grocery run at Costco"
        />

        <RecurringSettings
          isRecurring={form.isRecurring}
          recurringDay={form.recurringDay}
          onToggle={() => setForm((f) => ({ ...f, isRecurring: !f.isRecurring }))}
          onDayChange={(recurringDay) => setForm((f) => ({ ...f, recurringDay }))}
        />
      </form>
    </Modal>
  );
}
