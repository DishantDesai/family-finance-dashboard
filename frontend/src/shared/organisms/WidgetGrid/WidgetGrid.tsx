import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { SortableWidget } from "./SortableWidget";
import { WidgetPicker } from "./WidgetPicker";
import { useWidgetLayout } from "./useWidgetLayout";
import type { WidgetItem } from "./types";

interface WidgetGridProps {
  items: WidgetItem[];
  storageKey: string;
}

export function WidgetGrid({ items, storageKey }: WidgetGridProps) {
  const { visibleItems, hiddenItems, reorder, setVisible, resetLayout } = useWidgetLayout(
    storageKey,
    items,
  );
  const [editing, setEditing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorder(String(active.id), String(over.id));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative flex justify-end">
        <div className="flex items-center gap-2">
          {editing && (
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              + Add widget
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditing((e) => !e);
              setPickerOpen(false);
            }}
            className={[
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
              editing
                ? "bg-indigo-600 text-white shadow"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
            ].join(" ")}
          >
            {editing ? "Done" : "Customize"}
          </button>
        </div>
        <WidgetPicker
          open={pickerOpen}
          hiddenItems={hiddenItems}
          onAdd={(id) => {
            setVisible(id, true);
          }}
          onReset={resetLayout}
          onClose={() => setPickerOpen(false)}
        />
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={visibleItems.map((i) => i.id)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visibleItems.map((item) => (
              <SortableWidget
                key={item.id}
                item={item}
                editing={editing}
                onHide={(id) => setVisible(id, false)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
