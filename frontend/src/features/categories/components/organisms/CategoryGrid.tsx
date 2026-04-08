import { Pencil, Trash2, Lock } from "lucide-react";
import { Button } from "@/shared/atoms/Button/Button";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import type { Category } from "../../types/category.types";

interface CategoryGridProps {
  categories: Category[];
  onEdit: (category: Category) => void;
  onDelete: (id: string) => void;
}

const typeLabel: Record<string, string> = {
  expense: "Expense",
  income: "Income",
  both: "Both",
};

export function CategoryGrid({ categories, onEdit, onDelete }: CategoryGridProps) {
  if (categories.length === 0) {
    return (
      <EmptyState
        title="No categories yet"
        description="Add categories to organize your expenses and income."
        icon="🏷️"
      />
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
      {categories.map((cat) => (
        <div
          key={cat._id}
          className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col items-center gap-2 hover:shadow-md transition-shadow relative group"
          style={{ borderTopColor: cat.color, borderTopWidth: "3px" }}
        >
          <span className="text-3xl">{cat.emoji}</span>
          <p className="text-sm font-semibold text-slate-700 text-center leading-tight">
            {cat.name}
          </p>
          <div className="flex items-center gap-1">
            <div
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: cat.color }}
            />
            <span className="text-xs text-slate-400">{typeLabel[cat.type]}</span>
          </div>

          {cat.isDefault ? (
            <div className="flex items-center gap-1 text-xs text-slate-400 mt-1">
              <Lock className="h-3 w-3" />
              <span>Default</span>
            </div>
          ) : (
            <div className="flex gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(cat)}
                aria-label="Edit category"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDelete(cat._id)}
                aria-label="Delete category"
                className="text-rose-500 hover:text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
