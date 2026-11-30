import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getWidgetLayout, saveWidgetLayout, resetWidgetLayoutOnServer } from "./widgetLayout.api";
import type { WidgetItem, WidgetLayoutEntry } from "./types";

function loadLayout(storageKey: string): WidgetLayoutEntry[] | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveLayout(storageKey: string, layout: WidgetLayoutEntry[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(layout));
  } catch {
    // storage unavailable — layout just won't persist, non-fatal
  }
}

/**
 * Merges saved layout with the current default widget set: preserves user
 * order/visibility for known ids, appends newly-added widgets as visible,
 * and drops ids that no longer exist.
 */
function mergeLayout(saved: WidgetLayoutEntry[] | null, defaults: WidgetItem[]): WidgetLayoutEntry[] {
  const defaultIds = new Set(defaults.map((d) => d.id));
  const base = (saved ?? []).filter((entry) => defaultIds.has(entry.id));
  const knownIds = new Set(base.map((entry) => entry.id));
  const appended = defaults
    .filter((d) => !knownIds.has(d.id))
    .map((d) => ({ id: d.id, visible: d.defaultVisible ?? true }));
  return [...base, ...appended];
}

export function useWidgetLayout(storageKey: string, defaults: WidgetItem[]) {
  // localStorage seeds the very first render (fast, avoids a flash of the
  // default layout) — the backend is the actual source of truth once it
  // responds, so a different browser/device converges to the saved layout
  // instead of resetting to defaults.
  const [layout, setLayout] = useState<WidgetLayoutEntry[]>(() =>
    mergeLayout(loadLayout(storageKey), defaults),
  );
  const hydratedFromServer = useRef(false);

  useEffect(() => {
    let cancelled = false;
    hydratedFromServer.current = false;
    getWidgetLayout(storageKey)
      .then((serverLayout) => {
        if (cancelled || !serverLayout) return;
        setLayout(mergeLayout(serverLayout, defaults));
      })
      .catch(() => {
        // offline / backend unreachable — keep the localStorage-derived layout
      })
      .finally(() => {
        if (!cancelled) hydratedFromServer.current = true;
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Re-merge if the set of available widgets changes (e.g. after a deploy adds/removes one).
  useEffect(() => {
    setLayout((prev) => mergeLayout(prev, defaults));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaults.map((d) => d.id).join(",")]);

  useEffect(() => {
    saveLayout(storageKey, layout);
    // Don't push to the backend until we've heard back from it at least
    // once — otherwise the pre-hydration default layout could race ahead
    // of (and overwrite) a layout the user already saved from elsewhere.
    if (hydratedFromServer.current) {
      saveWidgetLayout(storageKey, layout).catch(() => {
        // non-fatal — localStorage still has it; next change will retry
      });
    }
  }, [storageKey, layout]);

  const itemsById = useMemo(() => {
    const map = new Map<string, WidgetItem>();
    for (const item of defaults) map.set(item.id, item);
    return map;
  }, [defaults]);

  const visibleItems = useMemo(
    () =>
      layout
        .filter((entry) => entry.visible)
        .map((entry) => itemsById.get(entry.id))
        .filter((item): item is WidgetItem => Boolean(item)),
    [layout, itemsById],
  );

  const hiddenItems = useMemo(
    () =>
      layout
        .filter((entry) => !entry.visible)
        .map((entry) => itemsById.get(entry.id))
        .filter((item): item is WidgetItem => Boolean(item)),
    [layout, itemsById],
  );

  const reorder = useCallback((activeId: string, overId: string) => {
    setLayout((prev) => {
      const oldIndex = prev.findIndex((e) => e.id === activeId);
      const newIndex = prev.findIndex((e) => e.id === overId);
      if (oldIndex === -1 || newIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(oldIndex, 1);
      next.splice(newIndex, 0, moved);
      return next;
    });
  }, []);

  const setVisible = useCallback((id: string, visible: boolean) => {
    setLayout((prev) => prev.map((e) => (e.id === id ? { ...e, visible } : e)));
  }, []);

  const resetLayout = useCallback(() => {
    setLayout(mergeLayout(null, defaults));
    resetWidgetLayoutOnServer(storageKey).catch(() => {
      // non-fatal — local layout is already reset; server cleanup can lag
    });
  }, [defaults, storageKey]);

  return { visibleItems, hiddenItems, reorder, setVisible, resetLayout };
}
