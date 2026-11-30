import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

export interface ResizableColumn<K extends string> {
  key: K;
  label: string;
  defaultWidth: number;
  minWidth: number;
  /** Set false to give a column a fixed width with no resize handle. */
  resizable?: boolean;
}

const KEYBOARD_STEP = 16;

function readStored<K extends string>(storageKey: string, columns: readonly ResizableColumn<K>[]) {
  const defaults = Object.fromEntries(columns.map((c) => [c.key, c.defaultWidth])) as Record<K, number>;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return defaults;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return defaults;
    const stored = parsed as Record<string, unknown>;
    for (const c of columns) {
      const w = stored[c.key];
      if (typeof w === "number" && Number.isFinite(w)) defaults[c.key] = Math.max(c.minWidth, w);
    }
    return defaults;
  } catch {
    return defaults;
  }
}

/**
 * Column widths that the user can drag (pointer), nudge (arrow keys on the handle) or reset
 * (double-click / Home). Widths persist in localStorage so the layout survives reloads.
 */
export function useResizableColumns<K extends string>(
  storageKey: string,
  columns: readonly ResizableColumn<K>[],
) {
  const [widths, setWidths] = useState<Record<K, number>>(() => readStored(storageKey, columns));
  const drag = useRef<{ key: K; startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(widths));
  }, [storageKey, widths]);

  const setWidth = useCallback(
    (key: K, width: number) => {
      const col = columns.find((c) => c.key === key);
      if (!col) return;
      setWidths((prev) => ({ ...prev, [key]: Math.max(col.minWidth, Math.round(width)) }));
    },
    [columns],
  );

  const resetWidth = useCallback(
    (key: K) => {
      const col = columns.find((c) => c.key === key);
      if (col) setWidth(key, col.defaultWidth);
    },
    [columns, setWidth],
  );

  const resetAll = useCallback(() => {
    setWidths(Object.fromEntries(columns.map((c) => [c.key, c.defaultWidth])) as Record<K, number>);
  }, [columns]);

  const getHandleProps = (key: K) => {
    const col = columns.find((c) => c.key === key);
    return {
      role: "separator" as const,
      tabIndex: 0,
      "aria-orientation": "vertical" as const,
      "aria-label": `Resize ${col?.label ?? key} column`,
      "aria-valuenow": widths[key],
      "aria-valuemin": col?.minWidth,
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { key, startX: e.clientX, startWidth: widths[key] };
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const d = drag.current;
        if (!d || d.key !== key) return;
        setWidth(key, d.startWidth + (e.clientX - d.startX));
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        drag.current = null;
        e.currentTarget.releasePointerCapture(e.pointerId);
      },
      onDoubleClick: () => resetWidth(key),
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.key === "ArrowRight") setWidth(key, widths[key] + KEYBOARD_STEP);
        else if (e.key === "ArrowLeft") setWidth(key, widths[key] - KEYBOARD_STEP);
        else if (e.key === "Home") resetWidth(key);
        else return;
        e.preventDefault();
      },
    };
  };

  const totalWidth = columns.reduce((sum, c) => sum + widths[c.key], 0);

  return { widths, totalWidth, getHandleProps, resetAll };
}
