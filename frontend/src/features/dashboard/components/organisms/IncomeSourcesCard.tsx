import { motion } from "framer-motion";
import { Wallet } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import type { IncomeSourceItem } from "../../types/dashboard.types";

interface IncomeSourcesCardProps {
  sources: IncomeSourceItem[];
}

const OWNER_COLOR: Record<string, string> = {
  Dishant: "#6366f1",
  Jhanvi: "#ec4899",
  Family: "#0ea5e9",
};

function ownerColor(owner: string): string {
  return OWNER_COLOR[owner] ?? "#64748b";
}

export function IncomeSourcesCard({ sources }: IncomeSourcesCardProps) {
  const total = sources.reduce((s, x) => s + x.amount, 0);
  const max = sources.reduce((m, x) => Math.max(m, x.amount), 0) || 1;
  const owners = Array.from(new Set(sources.map((s) => s.owner)));

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.05 }}
      className="flex flex-col rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-slate-400" />
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Income Sources
          </h3>
        </div>
        <span className="text-sm font-bold tabular-nums text-slate-900">
          {formatCAD(total)}
        </span>
      </div>

      {sources.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <span className="text-4xl">💸</span>
          <p className="mt-2 text-sm text-slate-500">No income recorded this month.</p>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-3">
            {sources.map((s, i) => (
              <div key={`${s.source}-${s.owner}`}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: ownerColor(s.owner) }}
                    />
                    {s.source}
                    <span className="text-slate-400">· {s.owner}</span>
                  </span>
                  <span className="tabular-nums font-medium text-slate-700">
                    {formatCAD(s.amount)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: ownerColor(s.owner) }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(s.amount / max) * 100}%` }}
                    transition={{ duration: 0.7, delay: 0.1 + i * 0.05, ease: "easeOut" }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Owner legend */}
          <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3">
            {owners.map((o) => (
              <span key={o} className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ownerColor(o) }} />
                {o}
              </span>
            ))}
          </div>
        </>
      )}
    </motion.div>
  );
}
