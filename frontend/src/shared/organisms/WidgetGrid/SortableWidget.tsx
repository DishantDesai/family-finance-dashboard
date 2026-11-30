import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { WidgetItem } from "./types";
import { SIZE_COL_SPAN } from "./types";

interface SortableWidgetProps {
  item: WidgetItem;
  editing: boolean;
  onHide: (id: string) => void;
}

export function SortableWidget({ item, editing, onHide }: SortableWidgetProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !editing || item.pinned,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={[
        SIZE_COL_SPAN[item.size],
        "relative",
        isDragging ? "z-20 opacity-70" : "",
        editing && !item.pinned ? "ring-2 ring-indigo-300 ring-offset-2 rounded-2xl" : "",
      ].join(" ")}
    >
      {editing && !item.pinned && (
        <div className="absolute -top-3 right-3 z-10 flex items-center gap-1">
          <button
            {...attributes}
            {...listeners}
            type="button"
            aria-label={`Drag to reorder ${item.title}`}
            className="cursor-grab active:cursor-grabbing rounded-full bg-white border border-slate-200 shadow-sm p-1.5 text-slate-500 hover:text-slate-700"
          >
            ⠿
          </button>
          <button
            type="button"
            onClick={() => onHide(item.id)}
            aria-label={`Remove ${item.title} from dashboard`}
            className="rounded-full bg-white border border-slate-200 shadow-sm p-1.5 text-slate-500 hover:text-rose-600"
          >
            ✕
          </button>
        </div>
      )}
      {item.node}
    </div>
  );
}
