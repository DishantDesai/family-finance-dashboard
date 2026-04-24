import { useState, useRef, useEffect } from "react";
import { ChevronRight, ChevronDown, Check, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Subcategory {
  _id: string;
  name: string;
  emoji?: string;
}

interface CategoryOption {
  _id: string;
  name: string;
  emoji: string;
  color: string;
  subcategories: Subcategory[];
}

interface CategoryPickerProps {
  categories: CategoryOption[];
  selectedCategoryId: string;
  selectedSubcategory: string;
  onSelect: (categoryId: string, subcategory: string) => void;
  required?: boolean;
  label?: string;
}

export function CategoryPicker({
  categories,
  selectedCategoryId,
  selectedSubcategory,
  onSelect,
  required,
  label = "Category",
}: CategoryPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedCat = categories.find((c) => c._id === selectedCategoryId);

  const displayLabel = selectedCat
    ? selectedSubcategory
      ? `${selectedCat.emoji} ${selectedCat.name} / ${selectedSubcategory}`
      : `${selectedCat.emoji} ${selectedCat.name}`
    : "";

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setExpandedCatId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCategoryClick = (cat: CategoryOption) => {
    if ((cat.subcategories ?? []).length > 0) {
      setExpandedCatId(expandedCatId === cat._id ? null : cat._id);
    }
    // Always allow selecting just the category (no sub required)
    onSelect(cat._id, "");
    if ((cat.subcategories ?? []).length === 0) {
      setIsOpen(false);
      setExpandedCatId(null);
    }
  };

  const handleSubcategoryClick = (catId: string, subName: string) => {
    onSelect(catId, subName);
    setIsOpen(false);
    setExpandedCatId(null);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect("", "");
  };

  return (
    <div className="flex flex-col gap-1" ref={containerRef}>
      <label className="text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-rose-400 ml-0.5">*</span>}
      </label>

      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className={`
          relative w-full text-left px-3 py-2.5 rounded-lg border transition-all duration-200
          ${isOpen
            ? "border-indigo-400 ring-2 ring-indigo-100 shadow-sm"
            : "border-slate-200 hover:border-slate-300"
          }
          bg-white text-sm
        `}
      >
        {displayLabel ? (
          <div className="flex items-center justify-between">
            <span
              className="font-medium truncate pr-6"
              style={{ color: selectedCat?.color }}
            >
              {displayLabel}
            </span>
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") handleClear(e as unknown as React.MouseEvent); }}
              className="absolute right-8 text-slate-300 hover:text-slate-500 transition-colors cursor-pointer"
              aria-label="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          </div>
        ) : (
          <span className="text-slate-400">Select a category</span>
        )}
        <ChevronDown
          className={`absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="relative z-50 mt-1 w-full bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden max-h-72 overflow-y-auto"
          >
            {categories.map((cat) => {
              const isExpanded = expandedCatId === cat._id;
              const isSelected = selectedCategoryId === cat._id;
              const subs = cat.subcategories ?? [];
              const hasSubs = subs.length > 0;

              return (
                <div key={cat._id}>
                  {/* Category row */}
                  <button
                    type="button"
                    onClick={() => handleCategoryClick(cat)}
                    className={`
                      w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors
                      ${isSelected && !selectedSubcategory
                        ? "bg-indigo-50"
                        : "hover:bg-slate-50"
                      }
                    `}
                  >
                    {/* Color dot */}
                    <div
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-lg shrink-0"
                      style={{ backgroundColor: `${cat.color}18` }}
                    >
                      {cat.emoji}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 truncate">
                        {cat.name}
                      </p>
                      {hasSubs && (
                        <p className="text-[11px] text-slate-400">
                          {subs.length} subcategor{subs.length === 1 ? "y" : "ies"}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isSelected && !selectedSubcategory && (
                        <Check className="h-4 w-4 text-indigo-500" />
                      )}
                      {hasSubs && (
                        <ChevronRight
                          className={`h-4 w-4 text-slate-300 transition-transform ${
                            isExpanded ? "rotate-90" : ""
                          }`}
                        />
                      )}
                    </div>
                  </button>

                  {/* Subcategory rows */}
                  <AnimatePresence>
                    {isExpanded && hasSubs && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="overflow-hidden"
                      >
                        <div
                          className="ml-5 border-l-2 pl-2 mb-1"
                          style={{ borderColor: `${cat.color}44` }}
                        >
                          {subs.map((sub) => {
                            const isSubSelected =
                              isSelected && selectedSubcategory === sub.name;

                            return (
                              <button
                                key={sub._id}
                                type="button"
                                onClick={() => handleSubcategoryClick(cat._id, sub.name)}
                                className={`
                                  w-full flex items-center gap-2 px-3 py-2 text-left rounded-md transition-colors text-sm
                                  ${isSubSelected
                                    ? "bg-indigo-50 text-indigo-700"
                                    : "hover:bg-slate-50 text-slate-600"
                                  }
                                `}
                              >
                                <span className="text-xs">{sub.emoji || ">"}</span>
                                <span className="flex-1 truncate">{sub.name}</span>
                                {isSubSelected && (
                                  <Check className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
