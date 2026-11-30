import { memo } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clock, HelpCircle, Link2Off } from "lucide-react";
import type { Item } from "../lib/types";
import { PRIORITY_STYLE, STALE_DAYS, cx, daysSince, relativeTime } from "../lib/ui";

export interface CardFlags {
  blockedBy: number[];
  stale: boolean;
  dimmed: boolean;
}

interface ItemCardProps {
  item: Item;
  flags: CardFlags;
  onOpen: (n: number) => void;
}

export function SortableItemCard({ item, flags, onOpen }: ItemCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { status: item.status },
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx("touch-none", isDragging && "opacity-30")}
      {...attributes}
      {...listeners}
      // dnd-kit's keyboard sensor uses Space/Enter to pick up; Enter alone (no drag) opens.
      onKeyDown={(e) => {
        if (e.key === "o") onOpen(item.number);
        listeners?.onKeyDown?.(e);
      }}
      aria-label={`${item.ref}: ${item.title}. Press Space to move, O to open.`}
    >
      <ItemCardBody item={item} flags={flags} onOpen={onOpen} />
    </div>
  );
}

export const ItemCardBody = memo(function ItemCardBody({ item, flags, onOpen, lifted }: ItemCardProps & { lifted?: boolean }) {
  return (
    <article
      onClick={() => onOpen(item.number)}
      className={cx(
        "group relative cursor-pointer rounded-xl border p-3 transition-[transform,box-shadow,border-color,background-color] duration-200",
        "border-white/[0.07] bg-ink-800/70 backdrop-blur-md hover:-translate-y-0.5 hover:border-white/15 hover:bg-ink-700/70 hover:shadow-[0_14px_30px_-16px_rgb(0_0_0/0.9)]",
        lifted && "rotate-[1.5deg] scale-[1.03] border-indigo-400/40 shadow-[0_24px_50px_-20px_rgb(99_102_241/0.5)]",
        flags.dimmed && "opacity-60 hover:opacity-100",
      )}
    >
      {item.priority === "P0" && (
        <span aria-hidden="true" className="absolute inset-y-3 left-0 w-0.5 rounded-full bg-rose-400 shadow-[0_0_10px_rgb(251_113_133)]" />
      )}
      <div className="mb-1.5 flex items-center gap-2">
        <span className="font-mono text-[10px] tracking-wide text-slate-500">{item.ref}</span>
        <span className={cx("ml-auto rounded-md px-1.5 py-px text-[10px] font-semibold ring-1", PRIORITY_STYLE[item.priority])}>
          {item.priority}
        </span>
      </div>
      <h3 className="line-clamp-2 text-[13px] font-medium leading-snug text-slate-100">{item.title}</h3>

      {item.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {item.tags.slice(0, 4).map((t) => (
            <span key={t} className="rounded-full bg-white/[0.05] px-1.5 py-px text-[10px] text-slate-400">
              #{t}
            </span>
          ))}
          {item.tags.length > 4 && <span className="text-[10px] text-slate-500">+{item.tags.length - 4}</span>}
        </div>
      )}

      <div className="mt-2.5 flex items-center gap-2.5 text-[10px] text-slate-500">
        {item.openQuestions > 0 && (
          <span className="flex items-center gap-0.5 text-violet-300" title={`${item.openQuestions} open question(s)`}>
            <HelpCircle className="size-3" /> {item.openQuestions}
          </span>
        )}
        {flags.blockedBy.length > 0 && (
          <span className="flex items-center gap-0.5 text-orange-300" title={`Waiting on ${flags.blockedBy.map((n) => `#${n}`).join(", ")}`}>
            <Link2Off className="size-3" /> {flags.blockedBy.map((n) => `#${n}`).join(" ")}
          </span>
        )}
        {flags.stale && (
          <span className="flex items-center gap-0.5 text-amber-300" title={`No activity for ${STALE_DAYS}+ days`}>
            <Clock className="size-3" /> {daysSince(item.lastActivityAt)}d
          </span>
        )}
        <span className="ml-auto">{relativeTime(item.lastActivityAt)}</span>
      </div>
    </article>
  );
});
