import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import toast from "react-hot-toast";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { EmojiPicker } from "@/shared/molecules/EmojiPicker/EmojiPicker";
import { useCategoryMutation } from "../../hooks/useCategories";
import type {
  Category,
  CreateCategoryDto,
  CategoryType,
  ExpenseType,
} from "../../types/category.types";

interface CategoryFormProps {
  open: boolean;
  onClose: () => void;
  category?: Category | null;
}

const TYPE_OPTIONS = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "both", label: "Both" },
];

// Expense-type pills — active styles keyed off the bucket's semantic color.
const EXPENSE_TYPE_OPTIONS: Array<{
  value: ExpenseType;
  label: string;
  emoji: string;
  activeClass: string;
}> = [
  {
    value: "need",
    label: "Need",
    emoji: "🏠",
    activeClass: "bg-slate-700 text-white border-slate-700",
  },
  {
    value: "want",
    label: "Want",
    emoji: "🎉",
    activeClass: "bg-amber-500 text-white border-amber-500",
  },
];

const defaultForm: CreateCategoryDto = {
  name: "",
  emoji: "🏷️",
  color: "#6366f1",
  type: "expense",
  expenseType: "need",
};

export function CategoryForm({ open, onClose, category }: CategoryFormProps) {
  const { createMutation, updateMutation } = useCategoryMutation();
  const isEditing = Boolean(category);
  const [form, setForm] = useState<CreateCategoryDto>(defaultForm);

  useEffect(() => {
    if (category) {
      setForm({
        name: category.name,
        emoji: category.emoji,
        color: category.color,
        type: category.type,
        expenseType: category.expenseType ?? "need",
      });
    } else {
      setForm(defaultForm);
    }
  }, [category, open]);

  // Escape closes drawer
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Category name is required.");
      return;
    }

    try {
      if (isEditing && category) {
        await updateMutation.mutateAsync({ id: category._id, dto: form });
        toast.success("Category updated.");
      } else {
        await createMutation.mutateAsync(form);
        toast.success("Category created.");
      }
      onClose();
    } catch {
      toast.error("Failed to save category.");
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  const headerName = form.name.trim() || (isEditing ? category?.name ?? "Edit Category" : "New Category");

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            role="dialog"
            aria-modal="true"
            aria-label={isEditing ? "Edit category" : "Add category"}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-sm bg-white shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div
              className="px-5 pt-5 pb-4 border-b border-slate-100 shrink-0"
              style={{ borderTopColor: form.color, borderTopWidth: 3 }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${form.color}20, ${form.color}40)`,
                    }}
                  >
                    {form.emoji}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-bold text-slate-800 text-lg leading-tight truncate">
                      {headerName}
                    </h2>
                    <p className="text-sm text-slate-400">
                      {isEditing ? "Edit category" : "Create a new category"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors shrink-0 mt-0.5"
                >
                  <X className="h-4 w-4 text-slate-600" />
                </button>
              </div>
            </div>

            {/* Body */}
            <form
              id="category-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4"
            >
              <Input
                label="Category Name"
                placeholder="e.g. Groceries"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                autoFocus
              />

              <Select
                label="Type"
                options={TYPE_OPTIONS}
                value={form.type}
                onChange={(e) =>
                  setForm((f) => ({ ...f, type: e.target.value as CategoryType }))
                }
              />

              {/* Expense-type bucket — only relevant when this category tracks spending */}
              {(form.type === "expense" || form.type === "both") && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-slate-700">
                    Expense Type
                  </label>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Expense type">
                    {EXPENSE_TYPE_OPTIONS.map((opt) => {
                      const active = (form.expenseType ?? "need") === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setForm((f) => ({ ...f, expenseType: opt.value }))
                          }
                          className={`rounded-full px-3 py-1.5 text-sm font-medium border transition-all ${
                            active
                              ? opt.activeClass
                              : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <span className="mr-1">{opt.emoji}</span>
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-400">
                    Used to classify spending in the Needs vs Wants breakdown.
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium text-slate-700">Emoji</label>
                <EmojiPicker
                  value={form.emoji}
                  onChange={(emoji) => setForm((f) => ({ ...f, emoji }))}
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-sm font-medium text-slate-700">Color</label>
                  <input
                    type="color"
                    value={form.color}
                    onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                    className="h-9 w-16 rounded-lg border border-slate-300 cursor-pointer p-0.5"
                  />
                </div>
                <div className="flex items-center gap-2 flex-1 mt-6">
                  <div
                    className="h-4 w-4 rounded-full"
                    style={{ backgroundColor: form.color }}
                  />
                  <span className="text-sm text-slate-500">{form.color}</span>
                </div>
              </div>
            </form>

            {/* Footer */}
            <div className="shrink-0 border-t border-slate-100 bg-slate-50/80 px-5 py-4 flex items-center justify-end gap-2">
              <Button variant="ghost" onClick={onClose} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" form="category-form" loading={isPending}>
                {isEditing ? "Save Changes" : "Create Category"}
              </Button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
