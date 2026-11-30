import { useMemo } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowUpRight, Repeat } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { useSubscriptions } from "@/features/subscriptions/hooks/useSubscriptions";
import { KIND_META } from "@/features/subscriptions/types/subscription.types";
import { daysUntil, summarize } from "@/features/subscriptions/utils/subscriptionMath";

export function SubscriptionsCard() {
  const { data, isLoading } = useSubscriptions();
  const summary = useMemo(() => summarize(data ?? []), [data]);
  const upcoming = useMemo(
    () =>
      (data ?? [])
        .filter((s) => s.status === "active")
        .map((s) => ({ sub: s, days: daysUntil(s.nextRenewalDate) }))
        .filter((u) => u.days >= 0)
        .sort((a, b) => a.days - b.days)
        .slice(0, 3),
    [data],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="flex h-full flex-col rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Repeat className="h-4 w-4 text-slate-400" />
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Subscriptions</h3>
        </div>
        <Link
          to="/subscriptions"
          className="flex items-center gap-0.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
        >
          Manage <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {isLoading ? (
        <Skeleton className="mt-4 h-24 w-full" />
      ) : summary.liveCount === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <span className="text-4xl">🔁</span>
          <p className="mt-2 text-sm text-slate-500">No subscriptions tracked yet.</p>
          <Link to="/subscriptions" className="mt-1 text-xs font-medium text-indigo-600">
            See what we found →
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-end gap-6">
            <div>
              <p className="text-3xl font-bold tabular-nums text-slate-900">{summary.liveCount}</p>
              <p className="text-xs text-slate-500">active</p>
            </div>
            <div>
              <p className="text-xl font-bold tabular-nums text-slate-800">{formatCAD(summary.monthlyTotal)}</p>
              <p className="text-xs text-slate-500">per month · {formatCAD(summary.yearlyTotal)}/yr</p>
            </div>
          </div>

          {summary.trialsEndingSoon.length > 0 && (
            <p className="mt-3 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
              ⏳ {summary.trialsEndingSoon.map((s) => s.name).join(", ")} — free trial ending this week
            </p>
          )}

          <ul className="mt-4 space-y-2">
            {upcoming.map(({ sub, days }) => (
              <li key={sub._id} className="flex items-center justify-between text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden>{KIND_META[sub.kind].emoji}</span>
                  <span className="truncate text-slate-700">{sub.name}</span>
                </span>
                <span className="shrink-0 tabular-nums text-slate-500">
                  {formatCAD(sub.amount)} · {days === 0 ? "today" : `${days}d`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </motion.div>
  );
}
