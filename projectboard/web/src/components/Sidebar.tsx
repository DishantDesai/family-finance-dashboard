import { useActionState, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LogOut, Plus, X } from "lucide-react";
import { useCreateProject } from "../hooks/queries";
import type { Project } from "../lib/types";
import { cx } from "../lib/ui";
import { Logo } from "./Logo";

interface SidebarProps {
  projects: Project[];
  loading: boolean;
  activeKey: string | null;
  apiUrl: string;
  onSelect: (key: string) => void;
  onDisconnect: () => void;
}

const SWATCHES = ["#6366f1", "#ec4899", "#10b981", "#f59e0b", "#06b6d4", "#a855f7", "#ef4444"] as const;

export function Sidebar({ projects, loading, activeKey, apiUrl, onSelect, onDisconnect }: SidebarProps) {
  const [creating, setCreating] = useState(false);

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-white/[0.06] bg-black/20 backdrop-blur-xl">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <Logo className="size-7" />
        <span className="font-semibold tracking-tight text-white">Projectboard</span>
      </div>

      <div className="flex items-center justify-between px-5 pb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Projects</span>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="rounded-md p-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
          aria-label={creating ? "Cancel new project" : "New project"}
          aria-expanded={creating}
        >
          {creating ? <X className="size-4" /> : <Plus className="size-4" />}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {creating && <NewProjectForm onDone={(key) => { setCreating(false); if (key) onSelect(key); }} />}
      </AnimatePresence>

      <nav className="scroll-thin flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Projects">
        {loading &&
          [0, 1, 2].map((i) => <div key={i} className="skeleton mx-2 my-1.5 h-8" />)}
        {projects.map((p) => {
          const active = p.key === activeKey;
          return (
            <button
              type="button"
              key={p.id}
              onClick={() => onSelect(p.key)}
              aria-current={active ? "page" : undefined}
              className={cx(
                "relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition",
                active ? "text-white" : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200",
              )}
            >
              {active && (
                <motion.span
                  layoutId="project-active"
                  className="absolute inset-0 rounded-lg bg-white/[0.07] ring-1 ring-white/10"
                  transition={{ type: "spring", stiffness: 400, damping: 34 }}
                />
              )}
              <span className="relative size-2 shrink-0 rounded-full" style={{ backgroundColor: p.color, boxShadow: `0 0 10px ${p.color}` }} />
              <span className="relative min-w-0 flex-1 truncate">{p.name}</span>
              <span className="relative font-mono text-[10px] text-slate-500">{p.key}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.06] px-5 py-3">
        <p className="truncate font-mono text-[10px] text-slate-500" title={apiUrl}>
          {apiUrl}
        </p>
        <button type="button" onClick={onDisconnect} className="btn-ghost -ml-3 mt-1 text-xs">
          <LogOut className="size-3.5" /> Disconnect
        </button>
      </div>
    </aside>
  );
}

function NewProjectForm({ onDone }: { onDone: (key: string | null) => void }) {
  const create = useCreateProject();
  const [color, setColor] = useState<string>(SWATCHES[0]);
  const [error, submit, pending] = useActionState(async (_prev: string | null, form: FormData) => {
    try {
      const p = await create.mutateAsync({
        key: String(form.get("key") ?? ""),
        name: String(form.get("name") ?? ""),
        color,
      });
      onDone(p.key);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Could not create project";
    }
  }, null);

  return (
    <motion.form
      action={submit}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className="overflow-hidden px-3"
    >
      <div className="glass mb-3 space-y-2 rounded-xl p-3">
        <input name="name" placeholder="Project name" className="field" required autoFocus />
        <input
          name="key"
          placeholder="KEY (e.g. APP)"
          className="field font-mono uppercase"
          required
          pattern="[A-Za-z][A-Za-z0-9]{1,9}"
          title="2-10 letters or digits, starting with a letter"
        />
        <div className="flex gap-1.5" role="radiogroup" aria-label="Colour">
          {SWATCHES.map((s) => (
            <button
              type="button"
              key={s}
              role="radio"
              aria-checked={color === s}
              aria-label={s}
              onClick={() => setColor(s)}
              className={cx("size-5 rounded-full transition", color === s ? "scale-110 ring-2 ring-white/70" : "opacity-60 hover:opacity-100")}
              style={{ backgroundColor: s }}
            />
          ))}
        </div>
        {error && <p className="text-xs text-rose-300">{error}</p>}
        <button type="submit" disabled={pending} className="btn-primary w-full">
          Create project
        </button>
      </div>
    </motion.form>
  );
}
