import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { useCreateItem, useUpdateItem } from "../hooks/queries";
import type { Column, Item, Project } from "../lib/types";
import { CATEGORY_STYLE, STALE_DAYS, cx, daysSince } from "../lib/ui";
import { ItemCardBody, SortableItemCard, type CardFlags } from "./ItemCard";

interface BoardProps {
  project: Project;
  /** Items after search/filters — what the board shows. */
  items: Item[];
  /** Every item, used to know whether dependencies are done. */
  allItems: Item[];
  filtered: boolean;
  captureColumn: string | null;
  onCaptureColumnChange: (id: string | null) => void;
  onOpen: (n: number) => void;
}

type Lanes = Record<string, Item[]>;
const COL_PREFIX = "col:";
const RANK_GAP = 1024;

function toLanes(columns: Column[], items: Item[]): Lanes {
  const lanes: Lanes = Object.fromEntries(columns.map((c) => [c.id, [] as Item[]]));
  for (const item of items) (lanes[item.status] ??= []).push(item);
  for (const list of Object.values(lanes)) list.sort((a, b) => a.rank - b.rank);
  return lanes;
}

function laneOf(lanes: Lanes, id: string): string | undefined {
  if (id.startsWith(COL_PREFIX)) return id.slice(COL_PREFIX.length);
  return Object.keys(lanes).find((k) => lanes[k]!.some((i) => i.id === id));
}

/** Rank between the new neighbours, so a move touches only the moved item. */
function rankAt(list: Item[], index: number): number {
  const prev = list[index - 1]?.rank;
  const next = list[index + 1]?.rank;
  if (prev === undefined && next === undefined) return RANK_GAP;
  if (prev === undefined) return next! - RANK_GAP;
  if (next === undefined) return prev + RANK_GAP;
  return (prev + next) / 2;
}

export function Board({ project, items, allItems, filtered, captureColumn, onCaptureColumnChange, onOpen }: BoardProps) {
  const updateItem = useUpdateItem(project.key);
  const baseLanes = useMemo(() => toLanes(project.columns, items), [project.columns, items]);
  const [dragLanes, setDragLanes] = useState<Lanes | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const lanes = dragLanes ?? baseLanes;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const flagsFor = useMemo(() => {
    const category = new Map(project.columns.map((c) => [c.id, c.category]));
    const statusByNumber = new Map(allItems.map((i) => [i.number, category.get(i.status)]));
    return (item: Item): CardFlags => {
      const cat = category.get(item.status);
      return {
        blockedBy: cat === "done" ? [] : item.dependsOn.filter((n) => statusByNumber.get(n) !== "done"),
        stale: cat === "active" && daysSince(item.lastActivityAt) >= STALE_DAYS,
        dimmed: cat === "done" || cat === "parked",
      };
    };
  }, [project.columns, allItems]);

  const activeItem = activeId ? items.find((i) => i.id === activeId) : undefined;

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(String(active.id));
    setDragLanes(baseLanes);
  };

  // Cross-column moves happen live while dragging so the target column opens a gap.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    setDragLanes((current) => {
      const l = current ?? baseLanes;
      const from = laneOf(l, String(active.id));
      const to = laneOf(l, String(over.id));
      if (!from || !to || from === to) return current;
      const moving = l[from]!.find((i) => i.id === active.id);
      if (!moving) return current;
      const target = l[to]!;
      const overIndex = target.findIndex((i) => i.id === over.id);
      const insertAt = overIndex >= 0 ? overIndex : target.length;
      return {
        ...l,
        [from]: l[from]!.filter((i) => i.id !== active.id),
        [to]: [...target.slice(0, insertAt), { ...moving, status: to }, ...target.slice(insertAt)],
      };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const l = dragLanes ?? baseLanes;
    setActiveId(null);
    setDragLanes(null);
    if (!over) return;
    const lane = laneOf(l, String(active.id));
    if (!lane) return;
    let list = l[lane]!;
    const from = list.findIndex((i) => i.id === active.id);
    const overIndex = list.findIndex((i) => i.id === over.id);
    if (overIndex >= 0 && overIndex !== from) list = arrayMove(list, from, overIndex);
    const index = list.findIndex((i) => i.id === active.id);
    const original = items.find((i) => i.id === active.id);
    if (!original || index < 0) return;
    const statusChanged = original.status !== lane;
    if (!statusChanged && index === baseLanes[lane]!.findIndex((i) => i.id === active.id)) return;
    updateItem.mutate({
      n: original.number,
      patch: { ...(statusChanged ? { status: lane } : {}), rank: rankAt(list, index) },
    });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setDragLanes(null);
      }}
    >
      <div className="scroll-thin flex h-full gap-3 overflow-x-auto px-6 pb-6">
        {project.columns.map((col, i) => (
          <BoardColumn
            key={col.id}
            index={i}
            project={project}
            column={col}
            items={lanes[col.id] ?? []}
            flagsFor={flagsFor}
            filtered={filtered}
            capturing={captureColumn === col.id}
            onCapturingChange={(on) => onCaptureColumnChange(on ? col.id : null)}
            onOpen={onOpen}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }}>
        {activeItem && <ItemCardBody item={activeItem} flags={flagsFor(activeItem)} onOpen={() => undefined} lifted />}
      </DragOverlay>
    </DndContext>
  );
}

interface BoardColumnProps {
  index: number;
  project: Project;
  column: Column;
  items: Item[];
  flagsFor: (i: Item) => CardFlags;
  filtered: boolean;
  capturing: boolean;
  onCapturingChange: (on: boolean) => void;
  onOpen: (n: number) => void;
}

function BoardColumn({ index, project, column, items, flagsFor, filtered, capturing, onCapturingChange, onOpen }: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: COL_PREFIX + column.id });
  const style = CATEGORY_STYLE[column.category];

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, type: "spring", stiffness: 300, damping: 30 }}
      aria-label={`${column.name} column`}
      className={cx(
        "glass relative flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl transition-shadow",
        isOver && `ring-2 ${style.ring}`,
      )}
    >
      <div aria-hidden="true" className={cx("pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b to-transparent", style.glow)} />
      <header className="relative flex items-center gap-2 px-4 pt-3.5 pb-2.5">
        <span className={cx("size-2 rounded-full", style.dot)} />
        <h2 className="text-[13px] font-semibold text-slate-200">{column.name}</h2>
        <motion.span key={items.length} initial={{ scale: 1.4 }} animate={{ scale: 1 }} className="rounded-full bg-white/[0.06] px-1.5 text-[11px] tabular-nums text-slate-400">
          {items.length}
        </motion.span>
        <button
          type="button"
          onClick={() => onCapturingChange(!capturing)}
          className="ml-auto rounded-md p-1 text-slate-500 transition hover:bg-white/5 hover:text-white"
          aria-label={`Add item to ${column.name}`}
        >
          <Plus className="size-4" />
        </button>
      </header>

      <AnimatePresence initial={false}>
        {capturing && <QuickCapture project={project} column={column} onClose={() => onCapturingChange(false)} />}
      </AnimatePresence>

      <div ref={setNodeRef} className="scroll-thin relative flex-1 space-y-2 overflow-y-auto px-3 pb-3">
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          {items.map((item) => (
            <SortableItemCard key={item.id} item={item} flags={flagsFor(item)} onOpen={onOpen} />
          ))}
        </SortableContext>
        {items.length === 0 && (
          <div className="grid h-24 place-items-center rounded-xl border border-dashed border-white/[0.07] text-xs text-slate-600">
            {filtered ? "No matches" : "Drop items here"}
          </div>
        )}
      </div>
    </motion.section>
  );
}

function QuickCapture({ project, column, onClose }: { project: Project; column: Column; onClose: () => void }) {
  const create = useCreateItem(project.key);
  const [title, setTitle] = useState("");

  const submit = () => {
    const t = title.trim();
    if (!t) return;
    create.mutate({ title: t, status: column.id });
    setTitle(""); // stay open for rapid-fire capture
  };

  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden px-3">
      <div className="mb-2 rounded-xl border border-indigo-400/30 bg-indigo-500/[0.06] p-2">
        <textarea
          autoFocus
          rows={2}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") onClose();
          }}
          placeholder={`What's the ${column.category === "triage" ? "idea" : "item"}?`}
          aria-label={`New item title in ${column.name}`}
          className="w-full resize-none bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
        />
        <div className="flex items-center justify-between text-[10px] text-slate-500">
          <span>Enter to add · Esc to close</span>
          {create.isError && <span className="text-rose-300">{create.error.message}</span>}
        </div>
      </div>
    </motion.div>
  );
}
