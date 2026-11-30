import { useMemo, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { Plus } from "lucide-react";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { OWNERS, type Owner } from "@/lib/constants/enums";
import { useSubscriptions } from "./hooks/useSubscriptions";
import { SubscriptionSummaryHero } from "./components/SubscriptionSummaryHero";
import { DetectedSubscriptions } from "./components/DetectedSubscriptions";
import { RenewalTimeline } from "./components/RenewalTimeline";
import { SubscriptionCard } from "./components/SubscriptionCard";
import { SubscriptionFormModal } from "./components/SubscriptionFormModal";
import type { Subscription } from "./types/subscription.types";
import { daysUntil, isLive, summarize } from "./utils/subscriptionMath";

type Tab = "live" | "paused" | "cancelled";

const TABS = [
  { key: "live", label: "Active & trials" },
  { key: "paused", label: "Paused" },
  { key: "cancelled", label: "Cancelled" },
] as const satisfies readonly { key: Tab; label: string }[];

function inTab(sub: Subscription, tab: Tab): boolean {
  return tab === "live" ? isLive(sub) : sub.status === tab;
}

/** Soonest-due first, with trials keyed off the day they convert. */
function dueDay(sub: Subscription): number {
  return daysUntil(sub.status === "trial" && sub.trialEndsAt ? sub.trialEndsAt : sub.nextRenewalDate);
}

export function SubscriptionsPage() {
  const { data: subscriptions, isLoading } = useSubscriptions();
  const [tab, setTab] = useState<Tab>("live");
  const [owner, setOwner] = useState<Owner | "all">("all");
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const all = useMemo(() => subscriptions ?? [], [subscriptions]);
  const summary = useMemo(() => summarize(all), [all]);
  const visible = useMemo(
    () =>
      all
        .filter((s) => inTab(s, tab) && (owner === "all" || s.owner === owner))
        .sort((a, b) => dueDay(a) - dueDay(b)),
    [all, tab, owner],
  );

  const openForm = (sub: Subscription | null) => {
    setEditing(sub);
    setFormOpen(true);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Subscriptions"
        subtitle="Everything that charges you on repeat, in one place."
        showMonthPicker={false}
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus className="mr-1 h-4 w-4" /> Add subscription
          </Button>
        }
      />

      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-3xl" />
      ) : (
        <SubscriptionSummaryHero summary={summary} />
      )}

      <DetectedSubscriptions />

      {!isLoading && all.length > 0 && (
        <div className="grid grid-cols-1 gap-6">
          <RenewalTimeline subscriptions={all} />

          <section aria-label="Your subscriptions" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <LayoutGroup id="subscription-tabs">
                <div role="tablist" className="inline-flex rounded-xl bg-slate-100 p-1">
                  {TABS.map((t) => {
                    const count = all.filter((s) => inTab(s, t.key)).length;
                    const selected = tab === t.key;
                    return (
                      <button
                        key={t.key}
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setTab(t.key)}
                        className={`relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                          selected ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="subscription-tab-pill"
                            className="absolute inset-0 rounded-lg bg-white shadow-sm"
                            transition={{ type: "spring", stiffness: 400, damping: 32 }}
                          />
                        )}
                        <span className="relative">
                          {t.label} <span className="tabular-nums text-slate-400">{count}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>

              <div className="inline-flex rounded-lg border border-slate-200 bg-white" role="group" aria-label="Filter by owner">
                {(["all", ...OWNERS] as const).map((o) => (
                  <button
                    key={o}
                    onClick={() => setOwner(o)}
                    aria-pressed={owner === o}
                    className={`px-3 py-1.5 text-sm font-medium transition-colors first:rounded-l-lg last:rounded-r-lg ${
                      owner === o ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {o === "all" ? "All" : o}
                  </button>
                ))}
              </div>
            </div>

            {visible.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-400">
                Nothing here.
              </p>
            ) : (
              <motion.div layout className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <AnimatePresence mode="popLayout">
                  {visible.map((s) => (
                    <SubscriptionCard key={s._id} subscription={s} onEdit={openForm} />
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </section>
        </div>
      )}

      {!isLoading && all.length === 0 && (
        <EmptyState
          icon="🔁"
          title="No subscriptions tracked yet"
          description="Add the suggestions above, or add one yourself. Free trials count too, so you never miss the day they start charging."
          action={{ label: "Add subscription", onClick: () => openForm(null) }}
        />
      )}

      <SubscriptionFormModal open={formOpen} subscription={editing} onClose={() => setFormOpen(false)} />
    </div>
  );
}
