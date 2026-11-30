import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, X, Search, ArrowLeft, Loader2, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { EmojiPicker } from "@/shared/molecules/EmojiPicker/EmojiPicker";
import {
  getCategories,
  createCategory,
} from "@/features/categories/api/categories.api";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import type { Category } from "@/features/categories/types/category.types";

interface CategoryPickerProps {
  selectedCategoryId: string;
  selectedSubcategory: string;
  onSelect: (categoryId: string, subcategory: string) => void;
  required?: boolean;
  label?: string;
  error?: string;
}

const PRESET_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#64748b",
  "#84cc16",
];

type View = "grid" | "create";

export function CategoryPicker({
  selectedCategoryId,
  selectedSubcategory,
  onSelect,
  required,
  label = "Category",
  error,
}: CategoryPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<View>("grid");
  const [search, setSearch] = useState("");

  // create-view state
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState("💰");
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const queryClient = useQueryClient();

  const { data: categories = [] } = useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: getCategories,
  });

  const createMutation = useMutation({
    mutationFn: createCategory,
    onSuccess: async (newCat) => {
      await queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.categories(),
      });
      onSelect(newCat._id, "");
      toast.success("Category created");
      closePicker();
    },
    onError: () => {
      toast.error("Failed to create category");
    },
  });

  const selectedCat = categories.find((c) => c._id === selectedCategoryId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, search]);

  // Reset state when opening
  useEffect(() => {
    if (isOpen) {
      setView("grid");
      setSearch("");
    }
  }, [isOpen]);

  // Lock body scroll when open
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  // Esc to close
  useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (view === "create") {
          setView("grid");
        } else {
          setIsOpen(false);
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, view]);

  // Autofocus name input when entering create view
  useEffect(() => {
    if (view === "create") {
      const t = setTimeout(() => nameInputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [view]);

  function closePicker() {
    setIsOpen(false);
  }

  function openCreateView(prefillName?: string) {
    setNewName(prefillName ?? "");
    setNewEmoji("💰");
    setNewColor(PRESET_COLORS[0]);
    setView("create");
  }

  function handleSelectCategory(cat: Category) {
    // Single click: expand subcategories (or select directly if none)
    onSelect(cat._id, "");
    if (!cat.subcategories || cat.subcategories.length === 0) {
      closePicker();
    }
  }

  function handleConfirmCategory(cat: Category) {
    // Double click: confirm selection and close
    onSelect(cat._id, "");
    closePicker();
  }

  function handleSelectSubcategory(subName: string) {
    if (!selectedCat) return;
    onSelect(selectedCat._id, subName);
    closePicker();
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    onSelect("", "");
  }

  function handleCreate() {
    const name = newName.trim();
    if (!name) {
      toast.error("Name is required");
      return;
    }
    createMutation.mutate({
      name,
      emoji: newEmoji || "💰",
      color: newColor,
      type: "expense",
      excludeFromTotals: false,
    });
  }

  // ─── Trigger ──────────────────────────────────────────────────────────────
  const triggerContent = selectedCat ? (
    <div className="flex items-center gap-2 min-w-0">
      <span className="text-lg leading-none">{selectedCat.emoji}</span>
      <span
        className="font-medium truncate text-sm"
        style={{ color: selectedCat.color }}
      >
        {selectedCat.name}
        {selectedSubcategory ? (
          <span className="text-slate-400 font-normal">
            {" "}
            / {selectedSubcategory}
          </span>
        ) : null}
      </span>
    </div>
  ) : (
    <span className="text-sm text-slate-400">Select category</span>
  );

  // ─── Overlay ──────────────────────────────────────────────────────────────
  const overlay = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cp-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={closePicker}
          className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center"
        >
          <motion.div
            key="cp-panel"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-sm w-full mx-4 max-h-[70vh] rounded-2xl bg-white shadow-2xl flex flex-col overflow-hidden mb-4 sm:mb-0"
          >
            <AnimatePresence mode="wait" initial={false}>
              {view === "grid" ? (
                <motion.div
                  key="grid"
                  initial={{ opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.18 }}
                  className="flex flex-col min-h-0 flex-1"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 pt-4 pb-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      Select Category
                    </h3>
                    <button
                      type="button"
                      onClick={closePicker}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      aria-label="Close"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Hint */}
                  <p className="px-4 pb-1 text-[11px] text-slate-400">
                    Single click to expand subcategories · Double click to
                    select
                  </p>

                  {/* Search */}
                  <div className="px-4 pb-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        autoFocus
                        placeholder="Search categories…"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white placeholder-slate-400 transition"
                      />
                    </div>
                  </div>

                  {/* Grid / Empty */}
                  <div className="flex-1 min-h-0 overflow-y-auto">
                    {filtered.length === 0 ? (
                      <div className="px-6 py-8 flex flex-col items-center text-center gap-3">
                        <div className="text-3xl">🔍</div>
                        <p className="text-sm text-slate-500">
                          No categories found
                        </p>
                        {search.trim() && (
                          <button
                            type="button"
                            onClick={() => openCreateView(search.trim())}
                            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                          >
                            Create &ldquo;{search.trim()}&rdquo;
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-0 p-3">
                        {Array.from(
                          { length: Math.ceil(filtered.length / 3) },
                          (_, rowIdx) => {
                            const row = filtered.slice(
                              rowIdx * 3,
                              rowIdx * 3 + 3,
                            );
                            const rowHasSelected = row.some(
                              (c) => c._id === selectedCategoryId,
                            );
                            const selectedInRow = rowHasSelected
                              ? row.find((c) => c._id === selectedCategoryId)
                              : null;
                            const hasSubs =
                              (selectedInRow?.subcategories?.length ?? 0) > 0;

                            return (
                              <div key={rowIdx}>
                                <div className="grid grid-cols-3 gap-2 mb-2">
                                  {row.map((cat) => {
                                    const isSelected =
                                      cat._id === selectedCategoryId;
                                    return (
                                      <button
                                        key={cat._id}
                                        type="button"
                                        onClick={() =>
                                          handleSelectCategory(cat)
                                        }
                                        onDoubleClick={() =>
                                          handleConfirmCategory(cat)
                                        }
                                        style={
                                          isSelected
                                            ? {
                                                borderColor: cat.color,
                                                backgroundColor: `${cat.color}15`,
                                              }
                                            : undefined
                                        }
                                        className={[
                                          "rounded-xl p-2.5 flex flex-col items-center gap-1 border-2 transition-all cursor-pointer",
                                          isSelected
                                            ? ""
                                            : "border-slate-100 bg-slate-50 hover:border-slate-200 hover:bg-white text-slate-600",
                                        ].join(" ")}
                                      >
                                        <span className="text-2xl leading-none">
                                          {cat.emoji}
                                        </span>
                                        <span
                                          className="text-[11px] font-medium text-center leading-tight line-clamp-2"
                                          style={
                                            isSelected
                                              ? { color: cat.color }
                                              : undefined
                                          }
                                        >
                                          {cat.name}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Inline subcategory accordion — only for the row containing the selected category */}
                                <AnimatePresence initial={false}>
                                  {rowHasSelected &&
                                    hasSubs &&
                                    selectedInRow && (
                                      <motion.div
                                        key={`subs-${selectedInRow._id}`}
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{
                                          duration: 0.18,
                                          ease: "easeInOut",
                                        }}
                                        className="overflow-hidden mb-2"
                                      >
                                        <div
                                          className="rounded-xl border p-2.5"
                                          style={{
                                            borderColor: `${selectedInRow.color}30`,
                                            backgroundColor: `${selectedInRow.color}08`,
                                          }}
                                        >
                                          <p
                                            className="text-[10px] font-semibold uppercase tracking-wider mb-2 px-0.5"
                                            style={{
                                              color: selectedInRow.color,
                                            }}
                                          >
                                            Subcategories
                                          </p>
                                          <div className="flex flex-wrap gap-1.5">
                                            {selectedInRow.subcategories.map(
                                              (sub) => {
                                                const active =
                                                  selectedSubcategory ===
                                                  sub.name;
                                                return (
                                                  <button
                                                    key={sub._id}
                                                    type="button"
                                                    onClick={() =>
                                                      handleSelectSubcategory(
                                                        sub.name,
                                                      )
                                                    }
                                                    style={
                                                      active
                                                        ? {
                                                            backgroundColor:
                                                              selectedInRow.color,
                                                            borderColor:
                                                              selectedInRow.color,
                                                            color: "#fff",
                                                          }
                                                        : {
                                                            borderColor: `${selectedInRow.color}55`,
                                                            color:
                                                              selectedInRow.color,
                                                          }
                                                    }
                                                    className="rounded-full px-3 py-1 text-xs border whitespace-nowrap transition-all hover:opacity-90"
                                                  >
                                                    {sub.emoji
                                                      ? `${sub.emoji} `
                                                      : ""}
                                                    {sub.name}
                                                  </button>
                                                );
                                              },
                                            )}
                                          </div>
                                        </div>
                                      </motion.div>
                                    )}
                                </AnimatePresence>
                              </div>
                            );
                          },
                        )}
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="border-t border-slate-100 p-3">
                    <button
                      type="button"
                      onClick={() => openCreateView()}
                      className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 hover:text-indigo-700 text-sm font-medium py-2 transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      New Category
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="create"
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 24 }}
                  transition={{ duration: 0.18 }}
                  className="flex flex-col min-h-0 flex-1"
                >
                  {/* Header */}
                  <div className="flex items-center gap-2 px-3 pt-3 pb-2">
                    <button
                      type="button"
                      onClick={() => setView("grid")}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                      aria-label="Back"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <h3 className="text-base font-semibold text-slate-900">
                      New Category
                    </h3>
                    <button
                      type="button"
                      onClick={closePicker}
                      className="ml-auto h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      aria-label="Close"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto px-4 pb-4 flex flex-col gap-4">
                    {/* Name */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-slate-600">
                        Name
                      </label>
                      <input
                        ref={nameInputRef}
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="e.g. Coffee"
                        autoFocus
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white placeholder-slate-400 transition"
                      />
                    </div>

                    {/* Emoji */}
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-medium text-slate-600">
                        Emoji
                      </label>
                      <EmojiPicker
                        value={newEmoji}
                        onChange={setNewEmoji}
                        placement="bottom-left"
                      />
                    </div>

                    {/* Color */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-slate-600">
                        Color
                      </label>
                      <div className="grid grid-cols-6 gap-2">
                        {PRESET_COLORS.map((color) => {
                          const active = color === newColor;
                          return (
                            <button
                              key={color}
                              type="button"
                              onClick={() => setNewColor(color)}
                              style={{
                                backgroundColor: color,
                                boxShadow: active
                                  ? `0 0 0 2px white, 0 0 0 4px ${color}`
                                  : undefined,
                              }}
                              className={[
                                "h-7 w-7 rounded-full cursor-pointer border-2 transition-all",
                                active
                                  ? "border-white"
                                  : "border-transparent hover:scale-110",
                              ].join(" ")}
                              aria-label={`Color ${color}`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Preview */}
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 flex items-center gap-3">
                      <div
                        className="h-10 w-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                        style={{ backgroundColor: `${newColor}20` }}
                      >
                        {newEmoji}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                          Preview
                        </p>
                        <p
                          className="text-sm font-medium truncate"
                          style={{ color: newColor }}
                        >
                          {newName.trim() || "Category name"}
                        </p>
                      </div>
                    </div>

                    {/* Submit */}
                    <button
                      type="button"
                      onClick={handleCreate}
                      disabled={createMutation.isPending || !newName.trim()}
                      className="w-full flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium py-2.5 transition-colors"
                    >
                      {createMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Creating…
                        </>
                      ) : (
                        "Create & Select"
                      )}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-sm font-medium text-slate-700">
          {label}
          {required && <span className="text-rose-400 ml-0.5">*</span>}
        </label>
      )}

      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={[
          "relative w-full text-left px-3 py-2.5 rounded-lg border transition-all duration-200",
          isOpen
            ? "border-indigo-400 ring-2 ring-indigo-100 shadow-sm"
            : error
            ? "border-rose-400 ring-2 ring-rose-100"
            : "border-slate-200 hover:border-slate-300",
          "bg-white",
        ].join(" ")}
      >
        <div className="flex items-center justify-between gap-2 pr-6">
          {triggerContent}
          {selectedCat && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  handleClear(e as unknown as React.MouseEvent);
                }
              }}
              className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors cursor-pointer"
              aria-label="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
        <ChevronDown
          className={`absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {error && <p className="text-xs text-rose-600">{error}</p>}

      {typeof document !== "undefined" && createPortal(overlay, document.body)}
    </div>
  );
}
