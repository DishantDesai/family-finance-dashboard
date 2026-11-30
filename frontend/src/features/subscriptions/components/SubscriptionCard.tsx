import { motion } from "framer-motion";
import { Pencil } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { BillCountdownRing } from "@/features/expenses/components/atoms/BillCountdownRing";
import { CYCLE_LABEL, KIND_META, type Subscription } from "../types/subscription.types";
import { daysUntil, formatDay, monthlyCost } from "../utils/subscriptionMath";

interface SubscriptionCardProps {
  subscription: Subscription;
  onEdit: (sub: Subscription) => void;
}

function StatusLine({ sub }: { sub: Subscription }) {
  if (sub.status === "trial" && sub.trialEndsAt) {
    const d = daysUntil(sub.trialEndsAt);
    const urgent = d <= 7;
    return (
      <p className={`text-xs font-semibold ${urgent ? "text-rose-600" : "text-amber-600"}`}>
        Free trial · {d <= 0 ? "ends today" : `ends in ${d} day${d === 1 ? "" : "s"}`}
        {urgent && " — cancel or keep?"}
      </p>
    );
  }
  if (sub.status === "paused") return <p className="text-xs font-medium text-slate-400">Paused</p>;
  if (sub.status === "cancelled") {
    return (
      <p className="text-xs font-medium text-slate-400">
        Cancelled{sub.cancelledAt ? ` ${formatDay(sub.cancelledAt)}` : ""}
      </p>
    );
  }
  return <p className="text-xs text-slate-500">Renews {formatDay(sub.nextRenewalDate)}</p>;
}

export function SubscriptionCard({ subscription: sub, onEdit }: SubscriptionCardProps) {
  const meta = KIND_META[sub.kind];
  const inactive = sub.status === "paused" || sub.status === "cancelled";
  const ringDays = sub.status === "trial" && sub.trialEndsAt ? sub.trialEndsAt : sub.nextRenewalDate;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={{ y: -2 }}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white transition-shadow hover:shadow-lg hover:shadow-slate-200/60 ${
        sub.status === "trial" ? "border-amber-200" : "border-slate-200/80"
      } ${inactive ? "opacity-60" : ""}`}
    >
      <div className="h-1 w-full" style={{ backgroundColor: meta.color }} />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl text-2xl"
            style={{ background: `linear-gradient(135deg, ${meta.color}18, ${meta.color}35)` }}
            aria-hidden
          >
            {meta.emoji}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(sub)}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white opacity-0 shadow-sm transition-opacity hover:border-indigo-300 hover:text-indigo-600 focus-visible:opacity-100 group-hover:opacity-100"
              aria-label={`Edit ${sub.name}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {!inactive && <BillCountdownRing daysUntilDue={daysUntil(ringDays)} size={26} />}
          </div>
        </div>

        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-slate-800" title={sub.name}>
            {sub.name}
          </h3>
          <p className="mt-0.5 truncate text-[11px] text-slate-400">
            {meta.label}
            {sub.accountId ? ` · ${sub.accountId.name}` : ""}
          </p>
        </div>

        <div className="mt-auto flex items-end justify-between">
          <div>
            <p className="text-base font-bold tabular-nums text-slate-800">
              {formatCAD(sub.amount)}
              <span className="text-xs font-medium text-slate-400"> /{CYCLE_LABEL[sub.billingCycle]}</span>
            </p>
            {sub.billingCycle !== "monthly" && (
              <p className="text-[11px] tabular-nums text-slate-400">≈ {formatCAD(monthlyCost(sub))}/mo</p>
            )}
          </div>
          <Avatar name={sub.owner} size="sm" />
        </div>

        <StatusLine sub={sub} />
      </div>
    </motion.article>
  );
}
