import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Search } from "lucide-react";
import { useRegisterQuickAdd } from "@/lib/context/QuickAddContext";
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

  const [searchText, setSearchText] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "income" | "both">("all");

  const filteredCategories = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return categories.filter((c) => {
      if (typeFilter !== "all" && c.type !== typeFilter) return false;
      if (q && !c.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categories, searchText, typeFilter]);

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setIsFormOpen(true);
  };

  const handleAddNew = () => {
    setEditingCategory(null);
    setIsFormOpen(true);
  };
  useRegisterQuickAdd(handleAddNew);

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

  const expenseCount = filteredCategories.filter(
    (c) => c.type === "expense" || c.type === "both"
  ).length;
  const incomeCount = filteredCategories.filter(
    (c) => c.type === "income" || c.type === "both"
  ).length;
  const totalSubs = filteredCategories.reduce(
    (acc, c) => acc + (c.subcategories?.length ?? 0),
    0
  );

  const TYPE_PILLS: { value: typeof typeFilter; label: string; activeClass: string }[] = [
    { value: "all", label: "All", activeClass: "bg-slate-700 text-white border-slate-700" },
    { value: "expense", label: "Expense", activeClass: "bg-rose-500 text-white border-rose-500" },
    { value: "income", label: "Income", activeClass: "bg-emerald-500 text-white border-emerald-500" },
    { value: "both", label: "Both", activeClass: "bg-violet-500 text-white border-violet-500" },
  ];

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

      {/* Search + type filter bar */}
      {!isLoading && categories.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-col sm:flex-row sm:items-center gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search categories..."
              aria-label="Search categories"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent placeholder-slate-400"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {TYPE_PILLS.map((pill) => {
              const active = typeFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => setTypeFilter(pill.value)}
                  className={[
                    "text-xs font-medium px-3 py-1.5 rounded-full border transition-all duration-150",
                    active
                      ? `${pill.activeClass} shadow-sm`
                      : "bg-white border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700",
                  ].join(" ")}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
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
          categories={filteredCategories}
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
