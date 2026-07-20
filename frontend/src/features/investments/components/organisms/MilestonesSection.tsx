import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Lock } from "lucide-react";
import { formatCAD } from "@/lib/helpers/currency";

interface MilestonesSectionProps {
  totalSavings: number;
  prevMonthSavings?: number;
}

interface Milestone {
  amount: number;
  emoji: string;
  label: string;
}

const MILESTONES: Milestone[] = [
  { amount: 10_000, emoji: "🌱", label: "First Step" },
  { amount: 25_000, emoji: "💪", label: "Building" },
  { amount: 50_000, emoji: "🔥", label: "On Fire" },
  { amount: 75_000, emoji: "💎", label: "Diamond" },
  { amount: 100_000, emoji: "🚀", label: "Six Figures" },
  { amount: 150_000, emoji: "⭐", label: "Star" },
  { amount: 200_000, emoji: "👑", label: "Legend" },
  { amount: 250_000, emoji: "🏆", label: "Champion" },
];

export function MilestonesSection({
  totalSavings,
  prevMonthSavings,
}: MilestonesSectionProps) {
  const reduceMotion = useReducedMotion();

  const enriched = useMemo(
    () =>
      MILESTONES.map((m, idx) => {
        const unlocked = totalSavings >= m.amount;
        const newlyUnlocked = unlocked && (prevMonthSavings ?? 0) < m.amount;
        const previousAmount = idx > 0 ? MILESTONES[idx - 1].amount : 0;
        const range = m.amount - previousAmount;
        const progress =
          unlocked
            ? 100
            : Math.max(
                0,
                Math.min(
                  100,
                  ((totalSavings - previousAmount) / Math.max(range, 1)) * 100
                )
              );
        return { ...m, unlocked, newlyUnlocked, progress };
      }),
    [totalSavings, prevMonthSavings]
  );

  const nextLocked = enriched.find((m) => !m.unlocked);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/70 backdrop-blur-xl p-5 shadow-[0_4px_32px_-8px_rgba(0,0,0,0.06)]">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Milestones</h3>
          <p className="text-[11px] text-slate-500">
            {enriched.filter((m) => m.unlocked).length} of {MILESTONES.length} unlocked
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {enriched.map((m) => (
          <MilestoneCard
            key={m.amount}
            milestone={m}
            reduceMotion={reduceMotion ?? false}
          />
        ))}
      </div>

      {nextLocked && (
        <div className="mt-4 rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 px-4 py-3">
          <p className="text-xs text-slate-600">
            Next: <span className="font-semibold">{nextLocked.emoji} {nextLocked.label}</span> —{" "}
            <span className="font-semibold tabular-nums text-indigo-700">
              {formatCAD(nextLocked.amount - totalSavings)}
            </span>{" "}
            away (<span className="tabular-nums">{Math.round(nextLocked.progress)}%</span>)
          </p>
        </div>
      )}
    </div>
  );
}

interface EnrichedMilestone extends Milestone {
  unlocked: boolean;
  newlyUnlocked: boolean;
  progress: number;
}

function MilestoneCard({
  milestone,
  reduceMotion,
}: {
  milestone: EnrichedMilestone;
  reduceMotion: boolean;
}) {
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    if (milestone.newlyUnlocked && !reduceMotion) {
      setShowConfetti(true);
      const t = setTimeout(() => setShowConfetti(false), 2000);
      return () => clearTimeout(t);
    }
  }, [milestone.newlyUnlocked, reduceMotion]);

  if (milestone.unlocked) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-emerald-500 p-4 text-white shadow-[0_4px_24px_-4px_rgba(99,102,241,0.5)]"
      >
        {/* Shimmer */}
        {!reduceMotion && (
          <motion.div
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
            animate={{ x: ["-100%", "100%"] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}
          />
        )}

        {showConfetti && <Confetti />}

        <div className="relative">
          <div className="text-3xl">{milestone.emoji}</div>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-white/90">
            {milestone.label}
          </p>
          <p className="text-sm font-bold tabular-nums">
            {formatCAD(milestone.amount)}
          </p>
          <p className="mt-1 text-[10px] font-medium text-white/80">Achieved ✓</p>
        </div>
      </motion.div>
    );
  }

  // Locked
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="relative overflow-hidden rounded-2xl bg-slate-100 p-4"
    >
      <div className="relative">
        <div className="flex items-start justify-between">
          <span className="text-3xl opacity-30 grayscale">{milestone.emoji}</span>
          <Lock className="h-3.5 w-3.5 text-slate-400" />
        </div>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          {milestone.label}
        </p>
        <p className="text-sm font-semibold tabular-nums text-slate-700">
          {formatCAD(milestone.amount)}
        </p>

        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-200">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${milestone.progress}%` }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="h-full bg-indigo-400"
          />
        </div>
        <p className="mt-1 text-[10px] tabular-nums text-slate-500">
          {Math.round(milestone.progress)}%
        </p>
      </div>
    </motion.div>
  );
}

function Confetti() {
  // Pre-compute deterministic-ish offsets so we don't re-render with new
  // randoms on every parent update.
  const particles = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => ({
        id: i,
        x: (Math.random() - 0.5) * 200,
        y: (Math.random() - 0.5) * 200,
        color: ["#fbbf24", "#34d399", "#60a5fa", "#f472b6", "#a78bfa"][i % 5],
      })),
    []
  );

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: p.color }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
          animate={{
            x: p.x,
            y: p.y,
            opacity: [0, 1, 0],
            scale: [0, 1, 0],
          }}
          transition={{
            duration: 1.6,
            delay: (p.id % 10) * 0.02,
            ease: "easeOut",
          }}
        />
      ))}
    </div>
  );
}
