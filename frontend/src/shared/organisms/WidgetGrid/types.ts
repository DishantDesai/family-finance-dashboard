import type { ReactNode } from "react";

export type WidgetSize = "full" | "large" | "medium" | "small";

export interface WidgetItem {
  id: string;
  title: string;
  size: WidgetSize;
  node: ReactNode;
  /** Widgets that can't be hidden (e.g. narrative banner) — always rendered, not draggable-off. */
  pinned?: boolean;
  /** Whether a widget the user has never seen before starts visible. Defaults to true, so
   * existing widgets keep their behavior — new opt-in widgets should pass `false` explicitly,
   * so they show up in the picker instead of silently growing the default dashboard. */
  defaultVisible?: boolean;
}

export interface WidgetLayoutEntry {
  id: string;
  visible: boolean;
}

export const SIZE_COL_SPAN: Record<WidgetSize, string> = {
  full: "col-span-1 lg:col-span-2",
  large: "col-span-1 lg:col-span-2",
  medium: "col-span-1",
  small: "col-span-1",
};
