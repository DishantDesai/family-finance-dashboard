import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { Modal } from "@/shared/organisms/Modal/Modal";
import { Input } from "@/shared/atoms/Input/Input";
import { Select } from "@/shared/atoms/Select/Select";
import { Button } from "@/shared/atoms/Button/Button";
import { EmojiPicker } from "@/shared/molecules/EmojiPicker/EmojiPicker";
import { useCategoryMutation } from "../../hooks/useCategories";
import type { Category, CreateCategoryDto, CategoryType } from "../../types/category.types";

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

const defaultForm: CreateCategoryDto = {
  name: "",
  emoji: "🏷️",
  color: "#6366f1",
  type: "expense",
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
      });
    } else {
      setForm(defaultForm);
    }
  }, [category, open]);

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

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Category" : "Add Category"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={isPending}>
            {isEditing ? "Save Changes" : "Add Category"}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Category Name"
          placeholder="e.g. Groceries"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          required
        />

        <Select
          label="Type"
          options={TYPE_OPTIONS}
          value={form.type}
          onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as CategoryType }))}
        />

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
    </Modal>
  );
}
