import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { monthLabel } from "@/lib/helpers/dates";

interface NarrativeBannerProps {
  narrative: string;
  month: string;
  loading?: boolean;
}

export function NarrativeBanner({ narrative, month, loading }: NarrativeBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-5 text-white shadow-[0_10px_40px_-12px_rgba(99,102,241,0.6)] sm:p-6"
    >
      {/* Animated gradient mesh accents */}
      <div className="pointer-events-none absolute inset-0 opacity-25">
        <motion.div
          className="absolute -left-10 -top-10 h-48 w-48 rounded-full bg-white/40 blur-3xl"
          animate={{ x: [0, 30, 0], y: [0, 20, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -bottom-14 right-10 h-56 w-56 rounded-full bg-fuchsia-300/40 blur-3xl"
          animate={{ x: [0, -24, 0], y: [0, -18, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <div className="relative flex items-center gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
          <Sparkles className="h-4.5 w-4.5 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
            {monthLabel(month)} · Overview
          </p>
          {loading ? (
            <div className="mt-1 h-5 w-72 max-w-full animate-pulse rounded bg-white/25" />
          ) : (
            <p className="mt-0.5 text-base font-semibold leading-snug sm:text-lg">
              {narrative}
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
