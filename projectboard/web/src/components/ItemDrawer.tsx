import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Trash2, X } from "lucide-react";
import { useDeleteItem, useItem, useUpdateItem } from "../hooks/queries";
import { PRIORITIES, type ItemDetail, type ItemPatch, type Project } from "../lib/types";
import { CATEGORY_STYLE, PRIORITY_LABEL, PRIORITY_STYLE, cx, relativeTime } from "../lib/ui";
import { Timeline } from "./Timeline";
import { Composer } from "./Composer";

interface ItemDrawerProps {
  project: Project;
  number: number;
  onClose: () => void;
  onNavigate: (n: number) => void;
}

export function ItemDrawer({ project, number, onClose, onNavigate }: ItemDrawerProps) {
  const { data: item, isLoading, error } = useItem(project.key, number);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  return (
    <>
      <motion.div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={item ? `${item.ref}: ${item.title}` : "Item"}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-white/10 bg-ink-900/90 shadow-2xl backdrop-blur-2xl"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 340, damping: 36 }}
      >
        <div className="flex items-center gap-2 border-b border-white/[0.06] px-5 py-3">
          <span className="font-mono text-xs text-slate-400">{item?.ref ?? `${project.key}-${number}`}</span>
          {item && <span className="text-[11px] text-slate-500">· updated {relativeTime(item.lastActivityAt)}</span>}
          <div className="ml-auto flex items-center gap-1">
            {item && <DeleteButton project={project} number={number} onDeleted={onClose} />}
            <button ref={closeRef} type="button" onClick={onClose} className="btn-ghost p-1.5" aria-label="Close">
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="scroll-thin flex-1 overflow-y-auto">
          {error ? (
            <p className="p-6 text-sm text-rose-300">{error.message}</p>
          ) : isLoading || !item ? (
            <div className="space-y-3 p-6">
              <div className="skeleton h-8 w-3/4" />
              <div className="skeleton h-24" />
              <div className="skeleton h-40" />
            </div>
          ) : (
            <ItemEditor project={project} item={item} onNavigate={onNavigate} />
          )}
        </div>
      </motion.aside>
    </>
  );
}

/** Local draft that follows the server value when it changes underneath (e.g. Claude edited it). */
function useDraft<T>(value: T) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  if (JSON.stringify(synced) !== JSON.stringify(value)) {
    setSynced(value);
    setDraft(value);
  }
  return [draft, setDraft] as const;
}

const parseNumbers = (s: string) =>
  [...new Set(s.split(/[\s,]+/).map((x) => Number(x.replace(/^.*-/, ""))).filter((n) => Number.isInteger(n) && n > 0))];
const parseList = (s: string, sep: RegExp) => [...new Set(s.split(sep).map((x) => x.trim()).filter(Boolean))];

function ItemEditor({ project, item, onNavigate }: { project: Project; item: ItemDetail; onNavigate: (n: number) => void }) {
  const update = useUpdateItem(project.key);
  const save = (patch: ItemPatch) => update.mutate({ n: item.number, patch });

  const [title, setTitle] = useDraft(item.title);
  const [summary, setSummary] = useDraft(item.summary);
  const [tags, setTags] = useDraft(item.tags.join(", "));
  const [deps, setDeps] = useDraft(item.dependsOn.join(", "));
  const [refs, setRefs] = useDraft(item.codeRefs.join("\n"));
  const column = project.columns.find((c) => c.id === item.status);

  return (
    <div className="space-y-6 p-5">
      <div className="space-y-3">
        <textarea
          value={title}
          rows={1}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title !== item.title && save({ title: title.trim() })}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())}
          aria-label="Title"
          className="field-sizing-content w-full resize-none bg-transparent text-xl font-semibold leading-snug text-white outline-none"
        />

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Status</span>
            <span className={cx("pointer-events-none absolute left-2.5 top-1/2 size-2 -translate-y-1/2 rounded-full", column && CATEGORY_STYLE[column.category].dot)} />
            <select
              value={item.status}
              onChange={(e) => save({ status: e.target.value })}
              className="field w-auto py-1 pl-6 text-xs"
            >
              {project.columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-1" role="radiogroup" aria-label="Priority">
            {PRIORITIES.map((p) => (
              <button
                type="button"
                key={p}
                role="radio"
                aria-checked={item.priority === p}
                title={PRIORITY_LABEL[p]}
                onClick={() => save({ priority: p })}
                className={cx(
                  "rounded-md px-2 py-1 text-[11px] font-semibold ring-1 transition",
                  item.priority === p ? PRIORITY_STYLE[p] : "text-slate-500 ring-white/10 hover:text-slate-300",
                )}
              >
                {p}
              </button>
            ))}
          </div>
          {update.isError && <span className="text-xs text-rose-300">{update.error.message}</span>}
        </div>
      </div>

      <section className="space-y-1.5">
        <Label>Description</Label>
        <textarea
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          onBlur={() => summary !== item.summary && save({ summary })}
          placeholder="What and why. Acceptance criteria, context, links…"
          className="field field-sizing-content scroll-thin min-h-28 max-h-72 resize-y font-normal leading-relaxed"
        />
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Tags</Label>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            onBlur={() => {
              const next = parseList(tags.toLowerCase(), /,/);
              if (next.join() !== item.tags.join()) save({ tags: next });
            }}
            placeholder="ui, backend"
            className="field"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Depends on</Label>
          <input
            value={deps}
            onChange={(e) => setDeps(e.target.value)}
            onBlur={() => {
              const next = parseNumbers(deps);
              if (next.join() !== item.dependsOn.join()) save({ dependsOn: next });
            }}
            placeholder="12, 14"
            className="field font-mono"
          />
          {item.dependsOn.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {item.dependsOn.map((n) => (
                <button key={n} type="button" onClick={() => onNavigate(n)} className="rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300 hover:bg-white/10">
                  {project.key}-{n}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label>Code references</Label>
          <textarea
            value={refs}
            onChange={(e) => setRefs(e.target.value)}
            onBlur={() => {
              const next = parseList(refs, /\n/);
              if (next.join() !== item.codeRefs.join()) save({ codeRefs: next });
            }}
            placeholder="One path per line"
            className="field field-sizing-content min-h-10 resize-y font-mono text-xs"
          />
        </div>
      </section>

      <section className="space-y-3">
        <Label>Timeline</Label>
        <Composer project={project} number={item.number} />
        <Timeline project={project} item={item} />
      </section>
    </div>
  );
}

function Label({ children }: { children: string }) {
  return <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{children}</h3>;
}

function DeleteButton({ project, number, onDeleted }: { project: Project; number: number; onDeleted: () => void }) {
  const del = useDeleteItem(project.key);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      onClick={() => (armed ? del.mutate(number, { onSuccess: onDeleted }) : setArmed(true))}
      className={cx("btn p-1.5 text-xs", armed ? "bg-rose-500/20 px-2.5 text-rose-200" : "text-slate-500 hover:bg-white/5 hover:text-rose-300")}
      aria-label={armed ? "Confirm delete" : "Delete item"}
    >
      <Trash2 className="size-4" />
      {armed && "Confirm delete"}
    </button>
  );
}
