import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  ArrowRightLeft,
  Bot,
  CheckCircle2,
  GitCommitHorizontal,
  HelpCircle,
  MessageSquare,
  NotebookPen,
  Pencil,
  Scale,
  Sparkles,
  User,
} from "lucide-react";
import { useResolveQuestion } from "../hooks/queries";
import type { Actor, ItemDetail, Project, TimelineEvent } from "../lib/types";
import { cx, relativeTime } from "../lib/ui";

interface TimelineProps {
  project: Project;
  item: ItemDetail;
}

/** Newest first. Edits are folded into a quiet line so decisions and notes stand out. */
export function Timeline({ project, item }: TimelineProps) {
  const events = [...item.timeline].reverse();
  const columnName = (id: string) => project.columns.find((c) => c.id === id)?.name ?? id;

  return (
    <ol className="relative space-y-3 before:absolute before:inset-y-2 before:left-[13px] before:w-px before:bg-white/[0.06]">
      {events.map((e, i) => (
        <motion.li
          key={e.id}
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: Math.min(i, 10) * 0.025 }}
          className="relative flex gap-3"
        >
          <EventIcon event={e} />
          <div className="min-w-0 flex-1 pt-0.5">
            <EventBody event={e} project={project} itemNumber={item.number} columnName={columnName} />
            <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
              <ActorBadge actor={e.actor} /> · {relativeTime(e.createdAt)}
            </p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}

const ICONS = {
  created: { icon: Sparkles, tone: "text-sky-300 bg-sky-500/10" },
  status_changed: { icon: ArrowRightLeft, tone: "text-slate-300 bg-white/5" },
  edited: { icon: Pencil, tone: "text-slate-500 bg-white/[0.03]" },
  decision: { icon: Scale, tone: "text-emerald-300 bg-emerald-500/10 ring-1 ring-emerald-400/20" },
  session_note: { icon: NotebookPen, tone: "text-amber-300 bg-amber-500/10 ring-1 ring-amber-400/20" },
  question: { icon: HelpCircle, tone: "text-violet-300 bg-violet-500/10 ring-1 ring-violet-400/20" },
  comment: { icon: MessageSquare, tone: "text-slate-300 bg-white/5" },
  commit: { icon: GitCommitHorizontal, tone: "text-pink-300 bg-pink-500/10" },
} as const satisfies Record<TimelineEvent["type"], { icon: typeof Sparkles; tone: string }>;

function EventIcon({ event }: { event: TimelineEvent }) {
  const resolved = event.type === "question" && event.resolvedAt;
  const { icon: Icon, tone } = resolved ? { icon: CheckCircle2, tone: "text-emerald-300 bg-emerald-500/10" } : ICONS[event.type];
  return (
    <span className={cx("relative z-10 grid size-7 shrink-0 place-items-center rounded-full backdrop-blur", tone)}>
      <Icon className="size-3.5" />
    </span>
  );
}

function ActorBadge({ actor }: { actor: Actor }) {
  const label = actor.name ?? (actor.kind === "user" ? "You" : actor.kind);
  const Icon = actor.kind === "agent" ? Bot : actor.kind === "git" ? GitCommitHorizontal : User;
  return (
    <span className={cx("inline-flex items-center gap-0.5", actor.kind === "agent" && "text-indigo-300")}>
      <Icon className="size-3" /> {label}
    </span>
  );
}

function Card({ children, tone }: { children: ReactNode; tone?: string }) {
  return <div className={cx("rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 text-sm", tone)}>{children}</div>;
}

function EventBody({
  event: e,
  project,
  itemNumber,
  columnName,
}: {
  event: TimelineEvent;
  project: Project;
  itemNumber: number;
  columnName: (id: string) => string;
}) {
  switch (e.type) {
    case "created":
      return <p className="text-sm text-slate-400">Created</p>;
    case "status_changed":
      return (
        <p className="text-sm text-slate-400">
          Moved <span className="text-slate-200">{columnName(e.from)}</span> → <span className="text-slate-200">{columnName(e.to)}</span>
        </p>
      );
    case "edited":
      return <p className="text-xs text-slate-500">Edited {e.fields.join(", ")}</p>;
    case "decision":
      return (
        <Card tone="border-emerald-400/15">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">Decision</p>
          <p className="mt-1 whitespace-pre-wrap text-slate-100">{e.decision}</p>
          {e.rationale && <p className="mt-1.5 whitespace-pre-wrap text-slate-400"><span className="text-slate-500">Why: </span>{e.rationale}</p>}
          {e.rejected.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-xs text-slate-500">
              {e.rejected.map((r) => (
                <li key={r} className="line-through decoration-slate-600">{r}</li>
              ))}
            </ul>
          )}
        </Card>
      );
    case "session_note":
      return (
        <Card tone="border-amber-400/15">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">Session hand-off</p>
          <p className="mt-1 whitespace-pre-wrap text-slate-200">{e.summary}</p>
          {e.next && (
            <p className="mt-2 rounded-lg bg-amber-500/[0.06] px-2.5 py-1.5 text-xs text-amber-100">
              <span className="font-semibold">Next → </span>
              {e.next}
            </p>
          )}
        </Card>
      );
    case "question":
      return <QuestionCard event={e} project={project} itemNumber={itemNumber} />;
    case "comment":
      return <Card><p className="whitespace-pre-wrap text-slate-300">{e.text}</p></Card>;
    case "commit":
      return (
        <p className="text-sm text-slate-400">
          <code className="rounded bg-white/5 px-1 font-mono text-[11px] text-pink-300">{e.sha.slice(0, 7)}</code>{" "}
          {e.message.split("\n")[0]}
          {e.branch && <span className="ml-1 text-[10px] text-slate-500">on {e.branch}</span>}
        </p>
      );
  }
}

function QuestionCard({
  event,
  project,
  itemNumber,
}: {
  event: Extract<TimelineEvent, { type: "question" }>;
  project: Project;
  itemNumber: number;
}) {
  const resolve = useResolveQuestion(project.key, itemNumber);
  const [answer, setAnswer] = useState("");
  const open = !event.resolvedAt;

  return (
    <Card tone={open ? "border-violet-400/20" : "opacity-80"}>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">{open ? "Open question" : "Answered"}</p>
      <p className="mt-1 whitespace-pre-wrap text-slate-100">{event.question}</p>
      {event.resolution && <p className="mt-1.5 whitespace-pre-wrap text-emerald-200/90">→ {event.resolution}</p>}
      {open && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (answer.trim()) resolve.mutate({ eventId: event.id, resolution: answer.trim() });
          }}
        >
          <input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Answer…" className="field py-1 text-xs" aria-label="Answer" />
          <button type="submit" disabled={!answer.trim() || resolve.isPending} className="btn-primary shrink-0 px-2.5 py-1 text-xs">
            Resolve
          </button>
        </form>
      )}
    </Card>
  );
}
