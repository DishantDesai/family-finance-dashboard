import { motion } from "motion/react";

interface EmptyStateProps {
  title: string;
  body: string;
  action?: { label: string; onClick: () => void };
}

/** Floating stack of ghost cards: an empty board that still looks like a board. */
export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <div className="grid h-full place-items-center p-8">
      <div className="flex max-w-sm flex-col items-center text-center">
        <div className="relative mb-6 h-24 w-40" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="glass absolute inset-x-0 h-12 rounded-xl"
              style={{ top: i * 14, scale: 1 - i * 0.06, opacity: 1 - i * 0.28, zIndex: 3 - i }}
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 3, repeat: Infinity, delay: i * 0.25, ease: "easeInOut" }}
            >
              <div className="m-3 h-2 w-2/3 rounded bg-white/10" />
              <div className="mx-3 h-2 w-1/3 rounded bg-white/5" />
            </motion.div>
          ))}
        </div>
        <h2 className="text-base font-semibold text-white">{title}</h2>
        <p className="mt-1 text-sm text-slate-400">{body}</p>
        {action && (
          <button type="button" className="btn-primary mt-5" onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
