import { useState, useRef, useEffect, useCallback } from "react";
import {
  Pencil,
  Trash2,
  Lock,
  Plus,
  X,
  Check,
  Tag,
  ChevronRight,
  GripVertical,
} from "lucide-react";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import { Button } from "@/shared/atoms/Button/Button";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { EmojiPicker } from "@/shared/molecules/EmojiPicker/EmojiPicker";
import toast from "react-hot-toast";
import { useCategories, useCategoryMutation } from "../../hooks/useCategories";
import type { Category, Subcategory } from "../../types/category.types";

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

const typeBadgeClass: Record<string, string> = {
  expense: "bg-rose-50 text-rose-600 border-rose-200",
  income: "bg-emerald-50 text-emerald-600 border-emerald-200",
  both: "bg-violet-50 text-violet-600 border-violet-200",
};

const expenseTypeMeta: Record<string, { label: string; className: string }> = {
  need: { label: "Need", className: "bg-slate-100 text-slate-600" },
  want: { label: "Want", className: "bg-amber-50 text-amber-700" },
};

// ─── Subcategory Drawer ────────────────────────────────────────────────────────
interface SubcategoryDrawerProps {
  category: Category;
  onClose: () => void;
}

interface SubEditState {
  subId: string;
  name: string;
  emoji: string;
}

function SubcategoryDrawer({ category, onClose }: SubcategoryDrawerProps) {
  const { addSubMutation, updateSubMutation, deleteSubMutation } = useCategoryMutation();
  // Read live cache so optimistic writes reflect here without prop changes
  const { data: allCategories = [] } = useCategories();
  const liveCategory = allCategories.find((c) => c._id === category._id) ?? category;
  const subs = liveCategory.subcategories ?? [];

  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState("");

  const [editing, setEditing] = useState<SubEditState | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const addInputRef = useRef<HTMLInputElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  // Close on backdrop click
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleAdd = async () => {
    if (!newName.trim()) {
      addInputRef.current?.focus();
      return;
    }
    try {
      await addSubMutation.mutateAsync({
        categoryId: category._id,
        dto: { name: newName.trim(), emoji: newEmoji },
      });
      toast.success(`Added "${newName.trim()}"`);
      setNewName("");
      setNewEmoji("");
    } catch {
      toast.error("Failed to add subcategory.");
    }
  };

  const handleSaveEdit = async () => {
    if (!editing || !editing.name.trim()) return;
    try {
      await updateSubMutation.mutateAsync({
        categoryId: category._id,
        subId: editing.subId,
        dto: { name: editing.name.trim(), emoji: editing.emoji },
      });
      toast.success("Subcategory updated.");
      setEditing(null);
    } catch {
      toast.error("Failed to update subcategory.");
    }
  };

  const handleDelete = async (sub: Subcategory) => {
    setDeletingId(sub._id);
    try {
      await deleteSubMutation.mutateAsync({ categoryId: category._id, subId: sub._id });
      toast.success(`Removed "${sub.name}"`);
    } catch {
      toast.error("Failed to remove subcategory.");
    } finally {
      setDeletingId(null);
    }
  };

  const startEdit = useCallback((sub: Subcategory) => {
    setEditing({ subId: sub._id, name: sub.name, emoji: sub.emoji ?? "" });
  }, []);

  return (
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
        ref={drawerRef}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 300 }}
        className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-sm bg-white shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div
          className="px-5 pt-5 pb-4 border-b border-slate-100 shrink-0"
          style={{ borderTopColor: category.color, borderTopWidth: 3 }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
                style={{ background: `linear-gradient(135deg, ${category.color}20, ${category.color}40)` }}
              >
                {category.emoji}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-slate-800 text-lg leading-tight">{category.name}</h2>
                  <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-0.5 rounded-full overflow-hidden inline-flex items-center justify-center min-w-[1.5rem]">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={subs.length}
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -8, opacity: 0 }}
                        transition={{ duration: 0.18 }}
                      >
                        {subs.length}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </div>
                <p className="text-sm text-slate-400">
                  subcategor{subs.length === 1 ? "y" : "ies"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-colors shrink-0 mt-0.5"
            >
              <X className="h-4 w-4 text-slate-600" />
            </button>
          </div>
        </div>

        {/* Subcategory list */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1.5">
          <AnimatePresence initial={false}>
            {subs.length === 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center gap-2 py-10 text-slate-400"
              >
                <Tag className="h-8 w-8 opacity-30" />
                <p className="text-sm">No subcategories yet</p>
                <p className="text-xs text-slate-300">Use the form below to add one</p>
              </motion.div>
            )}

            {subs.map((sub) => {
              const isEditing = editing?.subId === sub._id;
              return (
                <motion.div
                  key={sub._id}
                  layout
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {isEditing ? (
                    /* ── Edit mode ── */
                    <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
                      {/* Emoji + Name row */}
                      <div className="flex items-center gap-2">
                        <EmojiPicker
                          value={editing.emoji}
                          onChange={(emoji) => setEditing((prev) => prev ? { ...prev, emoji } : prev)}
                          placement="bottom-left"
                        />
                        <input
                          type="text"
                          value={editing.name}
                          onChange={(e) => setEditing((prev) => prev ? { ...prev, name: e.target.value } : prev)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveEdit();
                            if (e.key === "Escape") setEditing(null);
                          }}
                          autoFocus
                          placeholder="Subcategory name"
                          className="flex-1 text-sm px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
                        />
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleSaveEdit}
                          disabled={updateSubMutation.isPending}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                        >
                          <Check className="h-4 w-4" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-sm hover:bg-slate-200 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* ── Display mode ── */
                    <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 group/item transition-colors">
                      <div className="h-9 w-9 rounded-lg bg-slate-100 flex items-center justify-center text-lg shrink-0">
                        {sub.emoji || <Tag className="h-4 w-4 text-slate-300" />}
                      </div>
                      <span className="flex-1 text-sm font-medium text-slate-700 truncate">
                        {sub.name}
                      </span>
                      <div className="flex items-center gap-1 opacity-0 group-hover/item:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => startEdit(sub)}
                          className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          aria-label={`Edit ${sub.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sub)}
                          disabled={deletingId === sub._id}
                          className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50 transition-colors"
                          aria-label={`Delete ${sub.name}`}
                        >
                          {deletingId === sub._id ? (
                            <span className="h-3.5 w-3.5 border-2 border-rose-400 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Add new subcategory — pinned at bottom */}
        <div className="shrink-0 border-t border-slate-100 bg-slate-50/80 px-4 py-4 space-y-3">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Add subcategory</p>

          {/* Emoji + Name row */}
          <div className="flex items-center gap-2">
            <EmojiPicker value={newEmoji} onChange={setNewEmoji} placement="top-left" />
            <input
              ref={addInputRef}
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAdd();
                if (e.key === "Escape") { setNewName(""); setNewEmoji(""); }
              }}
              placeholder="e.g. Groceries, Netflix..."
              className="flex-1 text-sm px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white"
            />
          </div>

          {/* Add button */}
          <button
            type="button"
            onClick={handleAdd}
            disabled={addSubMutation.isPending || !newName.trim()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {addSubMutation.isPending ? (
              <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add Subcategory
          </button>
        </div>
      </motion.div>
    </>
  );
}

// ─── Category Card ─────────────────────────────────────────────────────────────
const cardVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.96 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: i * 0.04,
      duration: 0.35,
      ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number],
    },
  }),
};

export function CategoryGrid({ categories, onEdit, onDelete }: CategoryGridProps) {
  const [drawerCategory, setDrawerCategory] = useState<Category | null>(null);
  const [orderedCategories, setOrderedCategories] = useState<Category[]>(categories);

  // Sync local order with incoming list (e.g., after add/delete/filter changes)
  useEffect(() => {
    setOrderedCategories(categories);
  }, [categories]);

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
    <>
      <Reorder.Group
        axis="y"
        values={orderedCategories}
        onReorder={setOrderedCategories}
        as="div"
        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3"
      >
        {orderedCategories.map((cat, i) => {
          const subCount = cat.subcategories?.length ?? 0;
          return (
            <Reorder.Item
              key={cat._id}
              value={cat}
              as="div"
              custom={i}
              variants={cardVariants}
              initial="hidden"
              animate="visible"
              whileDrag={{ scale: 1.04, zIndex: 30, boxShadow: "0 20px 40px rgba(15,23,42,0.15)" }}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col items-center gap-2 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-300 relative group overflow-visible cursor-grab active:cursor-grabbing"
            >
              {/* Color accent strip */}
              <div
                className="absolute inset-x-0 top-0 h-1 rounded-t-2xl"
                style={{ backgroundColor: cat.color }}
              />

              {/* Drag handle hint (visual only — entire card is draggable via Reorder.Item) */}
              <div
                className="absolute top-2 right-2 opacity-0 group-hover:opacity-60 transition-opacity pointer-events-none"
                aria-hidden="true"
              >
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
              </div>

              {/* Emoji avatar */}
              <div
                className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl mt-1 transition-transform duration-200 group-hover:scale-110"
                style={{
                  background: `linear-gradient(135deg, ${cat.color}15, ${cat.color}30)`,
                }}
              >
                {cat.emoji}
              </div>

              {/* Name */}
              <p className="text-sm font-semibold text-slate-700 text-center leading-tight">
                {cat.name}
              </p>

              {/* Type badge */}
              <span
                className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${typeBadgeClass[cat.type]}`}
              >
                {typeLabel[cat.type]}
              </span>

              {/* Expense-type (50/30/20 bucket) badge */}
              {(cat.type === "expense" || cat.type === "both") &&
                expenseTypeMeta[cat.expenseType ?? "need"] && (
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                      expenseTypeMeta[cat.expenseType ?? "need"].className
                    }`}
                  >
                    {expenseTypeMeta[cat.expenseType ?? "need"].label}
                  </span>
                )}

              {/* Subcategory trigger button */}
              <button
                type="button"
                onClick={() => setDrawerCategory(cat)}
                className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full border border-slate-200 text-slate-500 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/60 transition-all duration-200 group/sub"
              >
                <Tag className="h-3 w-3" />
                <span>
                  {subCount > 0 ? `${subCount} sub${subCount !== 1 ? "s" : ""}` : "Add subs"}
                </span>
                <ChevronRight className="h-3 w-3 transition-transform group-hover/sub:translate-x-0.5" />
              </button>

              {/* Actions */}
              {cat.isDefault ? (
                <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-1">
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
                    className="!px-2 !py-1"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(cat._id)}
                    aria-label="Delete category"
                    className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 !px-2 !py-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </Reorder.Item>
          );
        })}
      </Reorder.Group>

      {/* Subcategory drawer */}
      <AnimatePresence>
        {drawerCategory && (
          <SubcategoryDrawer
            category={drawerCategory}
            onClose={() => setDrawerCategory(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
