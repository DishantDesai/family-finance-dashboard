import { useState } from "react";
import { motion } from "motion/react";
import { HelpCircle, MessageSquare, NotebookPen, Scale } from "lucide-react";
import { useAddEvent } from "../hooks/queries";
import type { NewEvent, Project } from "../lib/types";
import { cx } from "../lib/ui";

const MODES = [
  { id: "comment", label: "Comment", icon: MessageSquare },
  { id: "decision", label: "Decision", icon: Scale },
  { id: "question", label: "Question", icon: HelpCircle },
  { id: "session_note", label: "Hand-off", icon: NotebookPen },
] as const;

type Mode = (typeof MODES)[number]["id"];

export function Composer({ project, number }: { project: Project; number: number }) {
  const add = useAddEvent(project.key, number);
  const [mode, setMode] = useState<Mode>("comment");
  const [main, setMain] = useState("");
  const [extra, setExtra] = useState("");
  const [rejected, setRejected] = useState("");

  const build = (): NewEvent | null => {
    const m = main.trim();
    if (!m) return null;
    switch (mode) {
      case "comment":
        return { type: "comment", text: m };
      case "question":
        return { type: "question", question: m };
      case "decision":
        return {
          type: "decision",
          decision: m,
          rationale: extra.trim(),
          rejected: rejected.split("\n").map((r) => r.trim()).filter(Boolean),
        };
      case "session_note":
        return { type: "session_note", summary: m, next: extra.trim() };
    }
  };

  const submit = () => {
    const body = build();
    if (!body) return;
    add.mutate(body, {
      onSuccess: () => {
        setMain("");
        setExtra("");
        setRejected("");
      },
    });
  };

  const placeholder = {
    comment: "Add a note…",
    decision: "What did we decide?",
    question: "What still needs answering?",
    session_note: "What changed this session?",
  }[mode];

  return (
    <div className="rounded-xl border border-white/[0.08] bg-black/20 p-2.5">
      <div className="mb-2 flex gap-1" role="tablist" aria-label="Entry type">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => setMode(m.id)}
            className={cx("relative flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition", mode === m.id ? "text-white" : "text-slate-500 hover:text-slate-300")}
          >
            {mode === m.id && <motion.span layoutId="composer-tab" className="absolute inset-0 rounded-md bg-white/[0.08]" />}
            <m.icon className="relative size-3" />
            <span className="relative">{m.label}</span>
          </button>
        ))}
      </div>
      <textarea
        value={main}
        onChange={(e) => setMain(e.target.value)}
        onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && submit()}
        placeholder={placeholder}
        aria-label={placeholder}
        className="field field-sizing-content min-h-16 resize-none border-transparent bg-transparent px-1.5 focus:ring-0"
      />
      {(mode === "decision" || mode === "session_note") && (
        <textarea
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          placeholder={mode === "decision" ? "Why? (rationale)" : "What's the next step?"}
          aria-label={mode === "decision" ? "Rationale" : "Next step"}
          className="field field-sizing-content mt-1.5 min-h-10 resize-none text-xs"
        />
      )}
      {mode === "decision" && (
        <textarea
          value={rejected}
          onChange={(e) => setRejected(e.target.value)}
          placeholder="Rejected alternatives, one per line"
          aria-label="Rejected alternatives"
          className="field field-sizing-content mt-1.5 min-h-10 resize-none text-xs"
        />
      )}
      <div className="mt-2 flex items-center justify-end gap-2">
        {add.isError && <span className="mr-auto text-xs text-rose-300">{add.error.message}</span>}
        <span className="text-[10px] text-slate-600">⌘ Enter</span>
        <button type="button" onClick={submit} disabled={!main.trim() || add.isPending} className="btn-primary px-2.5 py-1 text-xs">
          Add
        </button>
      </div>
    </div>
  );
}
