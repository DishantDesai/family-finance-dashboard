import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, CreditCard, DollarSign, Target } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQuickAdd } from "@/lib/context/QuickAddContext";

const ACTIONS = [
  {
    label: "Add Expense",
    icon: CreditCard,
    color: "#f43f5e",
    bg: "rgba(244,63,94,0.15)",
    border: "rgba(244,63,94,0.4)",
    path: "/expenses",
  },
  {
    label: "Add Income",
    icon: DollarSign,
    color: "#10b981",
    bg: "rgba(16,185,129,0.15)",
    border: "rgba(16,185,129,0.4)",
    path: "/income",
  },
  {
    label: "Add Goal",
    icon: Target,
    color: "#a78bfa",
    bg: "rgba(167,139,250,0.15)",
    border: "rgba(167,139,250,0.4)",
    path: "/goals",
  },
] as const;

export function QuickAddFAB() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { trigger } = useQuickAdd();

  const handleAction = (path: string) => {
    setOpen(false);
    // Navigate and set a flag so the page auto-opens its form
    navigate(path, { state: { openForm: true } });
  };

  // Context-aware mode: a page registered an add handler — single-purpose FAB.
  if (trigger) {
    return (
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
        <motion.button
          onClick={() => trigger()}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.93 }}
          aria-label="Quick add"
          className="w-14 h-14 rounded-full flex items-center justify-center shadow-xl focus:outline-none"
          style={{
            background: "linear-gradient(135deg, #7c3aed, #06b6d4)",
            boxShadow: "0 0 24px rgba(124,58,237,0.5), 0 4px 16px rgba(0,0,0,0.4)",
          }}
        >
          <Plus className="h-6 w-6 text-white" />
        </motion.button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
      {/* Sub-actions */}
      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[-1]"
              onClick={() => setOpen(false)}
            />

            {/* Action buttons */}
            {[...ACTIONS].reverse().map((action, i) => {
              const Icon = action.icon;
              return (
                <motion.div
                  key={action.label}
                  initial={{ opacity: 0, x: 20, scale: 0.8 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 20, scale: 0.8 }}
                  transition={{
                    delay: i * 0.06,
                    type: "spring",
                    stiffness: 400,
                    damping: 25,
                  }}
                  className="flex items-center gap-3"
                >
                  {/* Label */}
                  <motion.span
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ delay: i * 0.06 + 0.05 }}
                    className="text-xs font-semibold text-slate-300 bg-slate-900/90 border border-slate-700/60 px-3 py-1.5 rounded-lg backdrop-blur-sm whitespace-nowrap shadow-lg"
                  >
                    {action.label}
                  </motion.span>

                  {/* Icon button */}
                  <button
                    onClick={() => handleAction(action.path)}
                    className="w-11 h-11 rounded-full flex items-center justify-center border transition-all duration-150 hover:scale-110 shadow-lg"
                    style={{
                      backgroundColor: action.bg,
                      borderColor: action.border,
                      color: action.color,
                      backdropFilter: "blur(12px)",
                    }}
                  >
                    <Icon className="h-4.5 w-4.5" style={{ width: "18px", height: "18px" }} />
                  </button>
                </motion.div>
              );
            })}
          </>
        )}
      </AnimatePresence>

      {/* Main FAB */}
      <motion.button
        onClick={() => setOpen((o) => !o)}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.93 }}
        className="w-14 h-14 rounded-full flex items-center justify-center shadow-xl focus:outline-none"
        style={{
          background: "linear-gradient(135deg, #7c3aed, #06b6d4)",
          boxShadow: "0 0 24px rgba(124,58,237,0.5), 0 4px 16px rgba(0,0,0,0.4)",
        }}
      >
        <motion.div
          animate={{ rotate: open ? 45 : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
        >
          {open ? (
            <X className="h-6 w-6 text-white" />
          ) : (
            <Plus className="h-6 w-6 text-white" />
          )}
        </motion.div>
      </motion.button>
    </div>
  );
}
