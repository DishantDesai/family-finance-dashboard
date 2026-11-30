import { motion } from "framer-motion";
import { AlarmClock, CalendarClock } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { useCountUp } from "@/features/dashboard/hooks/useCountUp";
import type { SubscriptionSummary } from "../utils/subscriptionMath";
import { daysUntil } from "../utils/subscriptionMath";

const OWNER_COLORS = { Dishant: "#818cf8", Jhanvi: "#f472b6", Family: "#34d399" } as const;

interface SubscriptionSummaryHeroProps {
  summary: SubscriptionSummary;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200/80">{label}</p>
      <p className="mt-1 text-[clamp(1.75rem,4vw,2.5rem)] font-bold leading-none tabular-nums text-white">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs text-indigo-200/70">{hint}</p>}
    </div>
  );
}

export function SubscriptionSummaryHero({ summary }: SubscriptionSummaryHeroProps) {
  const count = useCountUp(summary.liveCount, 700);
  const monthly = useCountUp(summary.monthlyTotal);
  const yearly = useCountUp(summary.yearlyTotal);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-violet-900 p-6 shadow-xl shadow-indigo-900/20"
      aria-label="Subscription totals"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-violet-500/30 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl"
      />

      <div className="relative grid grid-cols-1 gap-6 sm:grid-cols-3">
        <Stat
          label="Subscriptions"
          value={Math.round(count).toString()}
          hint={summary.trialCount > 0 ? `incl. ${summary.trialCount} on free trial` : "currently active"}
        />
        <Stat label="Per month" value={formatCAD(monthly)} hint="yearly plans spread evenly" />
        <Stat label="Per year" value={formatCAD(yearly)} hint="at today's prices" />
      </div>

      {summary.byOwner.length > 0 && (
        <div className="relative mt-6">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10" role="img"
            aria-label={summary.byOwner.map((o) => `${o.owner} ${formatCAD(o.monthly)} per month`).join(", ")}
          >
            {summary.byOwner.map((o, i) => (
              <motion.div
                key={o.owner}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.7, delay: 0.2 + i * 0.1, ease: "easeOut" }}
                style={{
                  width: `${(o.monthly / (summary.monthlyTotal || 1)) * 100}%`,
                  backgroundColor: OWNER_COLORS[o.owner],
                  transformOrigin: "left",
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {summary.byOwner.map((o) => (
              <span key={o.owner} className="flex items-center gap-1.5 text-xs text-indigo-100">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: OWNER_COLORS[o.owner] }} />
                {o.owner} · {o.count} · {formatCAD(o.monthly)}/mo
              </span>
            ))}
          </div>
        </div>
      )}

      {(summary.trialsEndingSoon.length > 0 || summary.renewingThisWeek.length > 0) && (
        <div className="relative mt-5 flex flex-wrap gap-2">
          {summary.trialsEndingSoon.map((s) => {
            const d = daysUntil(s.trialEndsAt!);
            return (
              <span
                key={s._id}
                className="flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-100 ring-1 ring-rose-300/40"
              >
                <AlarmClock className="h-3.5 w-3.5" />
                {s.name} trial {d <= 0 ? "ends today" : `ends in ${d} day${d === 1 ? "" : "s"}`}
              </span>
            );
          })}
          {summary.renewingThisWeek.length > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100 ring-1 ring-white/15">
              <CalendarClock className="h-3.5 w-3.5" />
              {summary.renewingThisWeek.length} renew{summary.renewingThisWeek.length === 1 ? "s" : ""} this week ·{" "}
              {formatCAD(summary.renewingThisWeek.reduce((sum, s) => sum + s.amount, 0))}
            </span>
          )}
        </div>
      )}
    </motion.section>
  );
}
