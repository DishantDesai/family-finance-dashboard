import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Radar, RotateCcw, X } from "lucide-react";
import toast from "react-hot-toast";
import { formatCAD } from "@/lib/helpers/currency";
import { Avatar } from "@/shared/atoms/Avatar/Avatar";
import { Button } from "@/shared/atoms/Button/Button";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { useSubscriptionCandidates, useSubscriptionMutations } from "../hooks/useSubscriptions";
import { CYCLE_LABEL, KIND_META, type SubscriptionCandidate } from "../types/subscription.types";
import { candidateToInput, formatDay } from "../utils/subscriptionMath";

const CONFIDENCE_STYLE = {
  high: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  medium: "bg-sky-50 text-sky-700 ring-sky-200",
  low: "bg-slate-100 text-slate-600 ring-slate-200",
} as const;

interface CandidateRowProps {
  candidate: SubscriptionCandidate;
  onAdd: (c: SubscriptionCandidate, asCancelled?: boolean) => void;
  onDismiss: (c: SubscriptionCandidate) => void;
}

function CandidateRow({ candidate: c, onAdd, onDismiss }: CandidateRowProps) {
  const meta = KIND_META[c.kind];
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
      className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white/80 p-4 sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
          style={{ background: `linear-gradient(135deg, ${meta.color}18, ${meta.color}38)` }}
          aria-hidden
        >
          {meta.emoji}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-semibold text-slate-800">{c.name}</p>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${CONFIDENCE_STYLE[c.confidence]}`}
            >
              {c.confidence} match
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {c.reasons.join(" · ")}
            {c.lastChargeDate && !c.likelyCancelled && ` · last charged ${formatDay(c.lastChargeDate)}`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:justify-end">
        <div className="text-right">
          <p className="font-bold tabular-nums text-slate-800">{formatCAD(c.amount)}</p>
          <p className="text-[11px] text-slate-400">per {CYCLE_LABEL[c.billingCycle]}</p>
        </div>
        <Avatar name={c.owner} size="sm" />
        {c.likelyCancelled ? (
          <>
            <Button size="sm" variant="secondary" onClick={() => onAdd(c)}>
              Still paying
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onAdd(c, true)}>
              Cancelled
            </Button>
          </>
        ) : (
          <Button size="sm" onClick={() => onAdd(c)}>
            Add
          </Button>
        )}
        <button
          type="button"
          onClick={() => onDismiss(c)}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label={`Not a subscription: ${c.name}`}
          title="Not a subscription"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </motion.li>
  );
}

export function DetectedSubscriptions() {
  const { data: candidates, isLoading } = useSubscriptionCandidates();
  const { createMutation, dismissMutation, restoreMutation } = useSubscriptionMutations();
  const [showInactive, setShowInactive] = useState(false);
  const [addingAll, setAddingAll] = useState(false);

  const current = (candidates ?? []).filter((c) => !c.likelyCancelled);
  const inactive = (candidates ?? []).filter((c) => c.likelyCancelled);

  const add = (c: SubscriptionCandidate, asCancelled = false) => {
    const input = candidateToInput(c);
    // "Still paying" overrides the detector's hunch that the charges stopped.
    input.status = asCancelled ? "cancelled" : "active";
    createMutation.mutate(input, {
      onSuccess: () => toast.success(asCancelled ? `${c.name} recorded as cancelled` : `Tracking ${c.name}`),
      onError: (err) => toast.error(err.message),
    });
  };

  const dismiss = (c: SubscriptionCandidate) => {
    dismissMutation.mutate(c.detectionKey, {
      onError: (err) => toast.error(err.message),
    });
  };

  const addAllCurrent = async () => {
    setAddingAll(true);
    const results = await Promise.allSettled(
      current.map((c) => createMutation.mutateAsync(candidateToInput(c))),
    );
    setAddingAll(false);
    const failed = results.filter((r) => r.status === "rejected").length;
    if (failed) toast.error(`${failed} could not be added`);
    else toast.success(`Now tracking ${results.length} subscriptions`);
  };

  if (isLoading) {
    return (
      <div className="rounded-3xl border border-slate-100 bg-white p-5">
        <Skeleton className="h-5 w-56" />
        <div className="mt-4 space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    );
  }

  if (!candidates || candidates.length === 0) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-200 bg-white/60 px-5 py-3">
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Radar className="h-4 w-4 text-slate-400" />
          No new subscriptions spotted in your transactions.
        </p>
        <button
          type="button"
          onClick={() => restoreMutation.mutate()}
          className="flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-indigo-600"
        >
          <RotateCcw className="h-3 w-3" /> Show dismissed again
        </button>
      </div>
    );
  }

  return (
    <section
      className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 p-5"
      aria-labelledby="detected-subs-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Radar className="h-4 w-4" />
            <span className="absolute inset-0 animate-ping rounded-xl bg-indigo-400/30 motion-reduce:hidden" />
          </div>
          <div>
            <h2 id="detected-subs-heading" className="font-bold text-slate-800">
              {current.length > 0
                ? `Found ${current.length} likely subscription${current.length === 1 ? "" : "s"}`
                : "A few past subscriptions to review"}
            </h2>
            <p className="text-xs text-slate-500">
              Spotted from your recurring expenses and imported statements. Add the real ones, dismiss the rest.
            </p>
          </div>
        </div>
        {current.length > 1 && (
          <Button size="sm" onClick={addAllCurrent} loading={addingAll}>
            Add all {current.length}
          </Button>
        )}
      </div>

      <ul className="mt-4 space-y-2.5">
        <AnimatePresence initial={false}>
          {current.map((c) => (
            <CandidateRow key={c.detectionKey} candidate={c} onAdd={add} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </ul>

      {inactive.length > 0 && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowInactive((v) => !v)}
            aria-expanded={showInactive}
            className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-800"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${showInactive ? "rotate-180" : ""}`} />
            {inactive.length} more with no recent charge — possibly cancelled
          </button>
          <AnimatePresence initial={false}>
            {showInactive && (
              <motion.ul
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-3 space-y-2.5 overflow-hidden"
              >
                <AnimatePresence initial={false}>
                  {inactive.map((c) => (
                    <CandidateRow key={c.detectionKey} candidate={c} onAdd={add} onDismiss={dismiss} />
                  ))}
                </AnimatePresence>
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
