import { motion } from "framer-motion";
import { formatCAD } from "@/lib/helpers/currency";
import { KIND_META, type Subscription } from "../types/subscription.types";
import { daysUntil, formatDay } from "../utils/subscriptionMath";

const WINDOW_DAYS = 30;

interface RenewalTimelineProps {
  subscriptions: Subscription[];
}

interface Marker {
  sub: Subscription;
  day: number;
  isTrialEnd: boolean;
}

/** Next 30 days on one track — clusters of renewals (or a trial about to convert) stand out
 *  at a glance in a way a sorted list doesn't. */
export function RenewalTimeline({ subscriptions }: RenewalTimelineProps) {
  const markers: Marker[] = subscriptions
    .flatMap((sub): Marker[] => {
      if (sub.status === "trial" && sub.trialEndsAt) {
        return [{ sub, day: daysUntil(sub.trialEndsAt), isTrialEnd: true }];
      }
      if (sub.status === "active") {
        return [{ sub, day: daysUntil(sub.nextRenewalDate), isTrialEnd: false }];
      }
      return [];
    })
    .filter((m) => m.day >= 0 && m.day <= WINDOW_DAYS)
    .sort((a, b) => a.day - b.day);

  const total = markers.filter((m) => !m.isTrialEnd).reduce((sum, m) => sum + m.sub.amount, 0);

  // Markers on the same day would sit exactly on top of each other; lift each repeat a row.
  const stackIndex = new Map<number, number>();
  const placed = markers.map((m) => {
    const idx = stackIndex.get(m.day) ?? 0;
    stackIndex.set(m.day, idx + 1);
    return { ...m, row: idx };
  });
  const maxRow = Math.max(0, ...placed.map((p) => p.row));

  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm" aria-labelledby="renewals-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="renewals-heading" className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Next 30 days
        </h2>
        <p className="text-sm text-slate-500">
          <span className="font-semibold tabular-nums text-slate-800">{formatCAD(total)}</span> due
        </p>
      </div>

      {markers.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">Nothing renews in the next 30 days.</p>
      ) : (
        <>
          <div className="relative mx-4 mt-4" style={{ height: 44 + maxRow * 34 }}>
            <div className="absolute inset-x-0 bottom-3 h-1 rounded-full bg-gradient-to-r from-rose-200 via-amber-100 to-slate-100" />
            {[0, 7, 14, 21, 30].map((d) => (
              <span
                key={d}
                className="absolute bottom-[-6px] -translate-x-1/2 text-[10px] text-slate-400"
                style={{ left: `${(d / WINDOW_DAYS) * 100}%` }}
              >
                {d === 0 ? "today" : `${d}d`}
              </span>
            ))}
            {placed.map((m, i) => {
              const meta = KIND_META[m.sub.kind];
              const label = m.isTrialEnd
                ? `${m.sub.name} free trial ends ${formatDay(m.sub.trialEndsAt!)}`
                : `${m.sub.name} renews ${formatDay(m.sub.nextRenewalDate)} for ${formatCAD(m.sub.amount)}`;
              return (
                <motion.div
                  key={`${m.sub._id}-${m.isTrialEnd}`}
                  initial={{ opacity: 0, y: 8, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: 0.05 * i, type: "spring", stiffness: 300, damping: 22 }}
                  className="group absolute -translate-x-1/2"
                  style={{ left: `${(m.day / WINDOW_DAYS) * 100}%`, bottom: 14 + m.row * 34 }}
                >
                  <div
                    tabIndex={0}
                    role="img"
                    aria-label={label}
                    title={label}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 bg-white text-base shadow-sm outline-none transition-transform group-hover:scale-110 focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                      m.isTrialEnd ? "border-rose-400" : ""
                    }`}
                    style={m.isTrialEnd ? undefined : { borderColor: meta.color }}
                  >
                    {m.isTrialEnd ? "⏳" : meta.emoji}
                  </div>
                </motion.div>
              );
            })}
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
            {markers.slice(0, 8).map((m) => (
              <li key={`${m.sub._id}-${m.isTrialEnd}-list`}>
                <span className="font-medium text-slate-700">{m.sub.name}</span>{" "}
                {m.isTrialEnd ? "trial ends" : "renews"} {m.day === 0 ? "today" : `in ${m.day}d`}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
