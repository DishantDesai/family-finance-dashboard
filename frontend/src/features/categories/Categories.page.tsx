import { useState } from "react";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { ConfirmDialog } from "@/shared/molecules/ConfirmDialog/ConfirmDialog";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import toast from "react-hot-toast";
import { useCategories, useCategoryMutation } from "./hooks/useCategories";
import { CategoryGrid } from "./components/organisms/CategoryGrid";
import { CategoryForm } from "./components/organisms/CategoryForm";
import type { Category } from "./types/category.types";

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

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Categories"
        subtitle="Manage your expense and income categories"
        showMonthPicker={false}
        actions={
          <Button onClick={handleAddNew} size="sm">
            + Add Category
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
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
