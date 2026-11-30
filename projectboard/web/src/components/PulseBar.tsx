import { motion } from "motion/react";
import { Activity, ArrowRight, Clock, HelpCircle, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { useBrief } from "../hooks/queries";
import type { Item } from "../lib/types";
import { cx } from "../lib/ui";

interface PulseBarProps {
  projectKey: string;
  onOpen: (n: number) => void;
}

/** The brief, at a glance: what Claude sees at session start, shown to the human too. */
export function PulseBar({ projectKey, onOpen }: PulseBarProps) {
  const { data: brief, isLoading } = useBrief(projectKey);

  if (isLoading || !brief) {
    return (
      <div className="grid grid-cols-2 gap-3 px-6 pb-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-[88px] rounded-2xl" />
        ))}
      </div>
    );
  }

  const questions = brief.openQuestions.filter((q) => q.type === "question");

  return (
    <div className="grid grid-cols-2 gap-3 px-6 pb-4 lg:grid-cols-4">
      <Tile index={0} icon={<Activity className="size-3.5" />} label="In progress" count={brief.active.length} tone="amber">
        <ItemLinks items={brief.active} onOpen={onOpen} empty="Nothing in flight" />
      </Tile>
      <Tile index={1} icon={<HelpCircle className="size-3.5" />} label="Open questions" count={questions.length} tone="violet">
        {questions.length === 0 ? (
          <Muted>All answered</Muted>
        ) : (
          questions.slice(0, 2).map((q) =>
            q.type === "question" ? (
              <button
                type="button"
                key={q.id}
                onClick={() => onOpen(Number(q.itemRef.split("-")[1]))}
                className="block w-full truncate text-left text-xs text-slate-300 hover:text-white"
              >
                <span className="font-mono text-[10px] text-slate-500">{q.itemRef}</span> {q.question}
              </button>
            ) : null,
          )
        )}
      </Tile>
      <Tile index={2} icon={<Clock className="size-3.5" />} label="Going stale" count={brief.stale.length} tone="rose">
        <ItemLinks items={brief.stale} onOpen={onOpen} empty="Everything's moving" />
      </Tile>
      <Tile index={3} icon={<Sparkles className="size-3.5" />} label="Next up" count={brief.nextUp.length} tone="emerald">
        <ItemLinks items={brief.nextUp} onOpen={onOpen} empty="Plan something next" arrow />
      </Tile>
    </div>
  );
}

const TONES = {
  amber: "text-amber-300 from-amber-500/10",
  violet: "text-violet-300 from-violet-500/10",
  rose: "text-rose-300 from-rose-500/10",
  emerald: "text-emerald-300 from-emerald-500/10",
} as const;

function Tile({
  index,
  icon,
  label,
  count,
  tone,
  children,
}: {
  index: number;
  icon: ReactNode;
  label: string;
  count: number;
  tone: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={cx("glass relative overflow-hidden rounded-2xl bg-gradient-to-br to-transparent p-3.5", TONES[tone].split(" ")[1])}
    >
      <div className={cx("flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider", TONES[tone].split(" ")[0])}>
        {icon} {label}
        <span className="ml-auto text-lg font-semibold tabular-nums tracking-normal text-white">{count}</span>
      </div>
      <div className="mt-1.5 space-y-0.5">{children}</div>
    </motion.div>
  );
}

function ItemLinks({ items, onOpen, empty, arrow }: { items: Item[]; onOpen: (n: number) => void; empty: string; arrow?: boolean }) {
  if (items.length === 0) return <Muted>{empty}</Muted>;
  return (
    <>
      {items.slice(0, 2).map((i) => (
        <button
          type="button"
          key={i.id}
          onClick={() => onOpen(i.number)}
          className="group flex w-full items-center gap-1 truncate text-left text-xs text-slate-300 hover:text-white"
        >
          <span className="font-mono text-[10px] text-slate-500">{i.ref}</span>
          <span className="truncate">{i.title}</span>
          {arrow && <ArrowRight className="ml-auto size-3 shrink-0 opacity-0 transition group-hover:opacity-100" />}
        </button>
      ))}
    </>
  );
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="text-xs text-slate-500">{children}</p>;
}
