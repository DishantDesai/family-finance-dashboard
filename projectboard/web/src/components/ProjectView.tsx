import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { Search } from "lucide-react";
import { useItems } from "../hooks/queries";
import { PRIORITIES, type Priority, type Project } from "../lib/types";
import { PRIORITY_STYLE, cx } from "../lib/ui";
import { Board } from "./Board";
import { ItemDrawer } from "./ItemDrawer";
import { PulseBar } from "./PulseBar";

interface ProjectViewProps {
  project: Project;
  openItem: number | null;
  onOpenItem: (n: number | null) => void;
}

export function ProjectView({ project, openItem, onOpenItem }: ProjectViewProps) {
  const { data: items, isLoading, error } = useItems(project.key);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [priorities, setPriorities] = useState<Set<Priority>>(new Set());
  const [tag, setTag] = useState<string | null>(null);
  const [captureColumn, setCaptureColumn] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Keyboard: "/" search, "n" new idea in the first column. Ignored while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "n") {
        e.preventDefault();
        setCaptureColumn(project.columns[0]?.id ?? null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [project.columns]);

  const allTags = useMemo(() => [...new Set((items ?? []).flatMap((i) => i.tags))].sort(), [items]);

  const visible = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return (items ?? []).filter(
      (i) =>
        (!q || i.title.toLowerCase().includes(q) || i.ref.toLowerCase() === q || i.summary.toLowerCase().includes(q)) &&
        (priorities.size === 0 || priorities.has(i.priority)) &&
        (!tag || i.tags.includes(tag)),
    );
  }, [items, deferredQuery, priorities, tag]);

  const filtered = Boolean(deferredQuery.trim()) || priorities.size > 0 || tag !== null;

  const togglePriority = (p: Priority) =>
    setPriorities((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 px-6 pt-6 pb-4">
        <div className="min-w-0 mr-auto">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: project.color, boxShadow: `0 0 14px ${project.color}` }} />
            <h1 className="truncate text-xl font-semibold tracking-tight text-white">{project.name}</h1>
            <span className="rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-slate-400">{project.key}</span>
          </div>
          {project.description && <p className="mt-0.5 max-w-2xl truncate text-sm text-slate-400">{project.description}</p>}
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Filter by priority">
          {PRIORITIES.map((p) => (
            <button
              type="button"
              key={p}
              aria-pressed={priorities.has(p)}
              onClick={() => togglePriority(p)}
              className={cx(
                "rounded-md px-2 py-1 text-[11px] font-semibold ring-1 transition",
                priorities.has(p) ? PRIORITY_STYLE[p] : "text-slate-500 ring-white/10 hover:text-slate-300",
              )}
            >
              {p}
            </button>
          ))}
        </div>

        {allTags.length > 0 && (
          <select
            value={tag ?? ""}
            onChange={(e) => setTag(e.target.value || null)}
            className="field w-auto py-1.5"
            aria-label="Filter by tag"
          >
            <option value="">All tags</option>
            {allTags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>
        )}

        <label className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (setQuery(""), e.currentTarget.blur())}
            placeholder="Search…"
            aria-label="Search items"
            className="field w-56 py-1.5 pl-8 pr-8"
          />
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-white/10 px-1 font-mono text-[10px] text-slate-500">
            /
          </kbd>
        </label>
      </header>

      <PulseBar projectKey={project.key} onOpen={onOpenItem} />

      <div className="min-h-0 flex-1">
        {error ? (
          <p className="px-6 text-sm text-rose-300">{error.message}</p>
        ) : isLoading ? (
          <div className="flex gap-3 px-6">
            {project.columns.map((c) => (
              <div key={c.id} className="skeleton h-80 w-72 shrink-0 rounded-2xl" />
            ))}
          </div>
        ) : (
          <Board
            project={project}
            items={visible}
            allItems={items ?? []}
            filtered={filtered}
            captureColumn={captureColumn}
            onCaptureColumnChange={setCaptureColumn}
            onOpen={onOpenItem}
          />
        )}
      </div>

      <AnimatePresence>
        {openItem !== null && (
          <ItemDrawer key={openItem} project={project} number={openItem} onClose={() => onOpenItem(null)} onNavigate={onOpenItem} />
        )}
      </AnimatePresence>
    </div>
  );
}
