import { motion } from "framer-motion";
import { Landmark } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import type { InvestmentAccountItem } from "../../types/dashboard.types";

interface InvestmentAccountsCardProps {
  accounts: InvestmentAccountItem[];
}

const OWNER_BADGE: Record<string, string> = {
  Dishant: "bg-indigo-50 text-indigo-600",
  Jhanvi: "bg-pink-50 text-pink-600",
};

const TYPE_LABEL: Record<string, string> = {
  registered: "Registered",
  gic: "GIC",
  savings: "Savings",
};

export function InvestmentAccountsCard({ accounts }: InvestmentAccountsCardProps) {
  const sorted = [...accounts].sort((a, b) => b.latestBalance - a.latestBalance);
  const total = sorted.reduce((s, a) => s + a.latestBalance, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="flex flex-col rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Landmark className="h-4 w-4 text-slate-400" />
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Investment Accounts
          </h3>
        </div>
        <span className="text-sm font-bold tabular-nums text-slate-900">
          {formatCAD(total)}
        </span>
      </div>

      {sorted.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <span className="text-4xl">🏦</span>
          <p className="mt-2 text-sm text-slate-500">No accounts to show.</p>
        </div>
      ) : (
        <div className="mt-3 flex flex-col divide-y divide-slate-100">
          {sorted.map((a, i) => (
            <motion.div
              key={a.accountId}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: 0.05 + i * 0.05 }}
              className="flex items-center justify-between py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium text-slate-800">{a.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    OWNER_BADGE[a.owner] ?? "bg-slate-100 text-slate-600"
                  }`}
                >
                  {a.owner}
                </span>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                  {TYPE_LABEL[a.type] ?? a.type}
                </span>
              </div>
              <span className="flex-shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                {formatCAD(a.latestBalance)}
              </span>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
