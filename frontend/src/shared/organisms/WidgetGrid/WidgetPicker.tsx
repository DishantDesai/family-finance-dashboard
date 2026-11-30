import { AnimatePresence, motion } from "framer-motion";
import type { WidgetItem } from "./types";

interface WidgetPickerProps {
  open: boolean;
  hiddenItems: WidgetItem[];
  onAdd: (id: string) => void;
  onReset: () => void;
  onClose: () => void;
}

export function WidgetPicker({ open, hiddenItems, onAdd, onReset, onClose }: WidgetPickerProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.15 }}
          className="absolute right-0 top-full mt-2 w-72 rounded-2xl border border-slate-200 bg-white shadow-lg p-3 z-30"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Add a widget
            </span>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 text-sm"
              aria-label="Close widget picker"
            >
              ✕
            </button>
          </div>

          {hiddenItems.length === 0 ? (
            <p className="text-sm text-slate-500 py-3 text-center">
              Every widget is already on your dashboard.
            </p>
          ) : (
            <ul className="flex flex-col gap-1 max-h-64 overflow-y-auto">
              {hiddenItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onAdd(item.id)}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                  >
                    {item.title}
                    <span className="text-indigo-500 font-semibold">+ Add</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            onClick={onReset}
            className="mt-2 w-full text-xs text-slate-400 hover:text-slate-600 py-1"
          >
            Reset to default layout
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
