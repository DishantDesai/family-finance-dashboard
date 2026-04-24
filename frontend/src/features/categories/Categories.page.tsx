import { useState } from "react";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import toast from "react-hot-toast";
import { useCategories, useCategoryMutation } from "./hooks/useCategories";
import { CategoryGrid } from "./components/organisms/CategoryGrid";
import { CategoryForm } from "./components/organisms/CategoryForm";
import type { Category } from "./types/category.types";

function CategorySkeleton({ index }: { index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col items-center gap-3 relative overflow-hidden"
    >
      {/* Shimmer overlay */}
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />

      <div className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-slate-200" />
      <div className="h-12 w-12 rounded-xl bg-slate-100 mt-1" />
      <div className="h-4 w-20 rounded-md bg-slate-100" />
      <div className="h-4 w-14 rounded-full bg-slate-50" />
      <div className="h-3 w-16 rounded bg-slate-50 mt-1" />
    </motion.div>
  );
}

export function CategoriesPage() {
  const { data: categories = [], isLoading } = useCategories();
  const { deleteMutation } = useCategoryMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setIsFormOpen(true);
  };

  const handleAddNew = () => {
    setEditingCategory(null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingCategory(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingId) return;
    try {
      await deleteMutation.mutateAsync(deletingId);
      toast.success("Category deleted.");
    } catch {
      toast.error("Failed to delete category. It may be in use.");
    } finally {
      setDeletingId(null);
    }
  };

  const expenseCount = categories.filter(
    (c) => c.type === "expense" || c.type === "both"
  ).length;
  const incomeCount = categories.filter(
    (c) => c.type === "income" || c.type === "both"
  ).length;
  const totalSubs = categories.reduce(
    (acc, c) => acc + (c.subcategories?.length ?? 0),
    0
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Categories"
        subtitle="Manage your expense and income categories"
        showMonthPicker={false}
        actions={
          <Button onClick={handleAddNew} size="sm">
            <Plus className="h-4 w-4" />
            Add Category
          </Button>
        }
      />

      {/* Quick stats */}
      {!isLoading && categories.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex items-center gap-3 flex-wrap"
        >
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200/80 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">
              {categories.length}
            </span>
            categories
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200/60 text-xs text-rose-500">
            <span className="font-semibold text-rose-700">{expenseCount}</span>
            expense
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/60 text-xs text-emerald-500">
            <span className="font-semibold text-emerald-700">
              {incomeCount}
            </span>
            income
          </div>
          {totalSubs > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-200/60 text-xs text-violet-500">
              <span className="font-semibold text-violet-700">{totalSubs}</span>
              subcategories
            </div>
          )}
        </motion.div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <CategorySkeleton key={i} index={i} />
          ))}
        </div>
      ) : (
        <CategoryGrid
          categories={categories}
          onEdit={handleEdit}
          onDelete={(id) => setDeletingId(id)}
        />
      )}

      <CategoryForm
        open={isFormOpen}
        onClose={handleCloseForm}
        category={editingCategory}
      />

      <ConfirmDialog
        open={Boolean(deletingId)}
        title="Delete Category"
        message="Are you sure you want to delete this category? Expenses and income using this category may be affected."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingId(null)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
