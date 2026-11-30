import type { ColumnCategory, Priority } from "./types";

/** Visual identity per column *category*, so custom-named columns still read correctly. */
export const CATEGORY_STYLE = {
  triage: { dot: "bg-sky-400", text: "text-sky-300", glow: "from-sky-500/15", ring: "ring-sky-400/40" },
  discussion: { dot: "bg-violet-400", text: "text-violet-300", glow: "from-violet-500/15", ring: "ring-violet-400/40" },
  todo: { dot: "bg-indigo-400", text: "text-indigo-300", glow: "from-indigo-500/15", ring: "ring-indigo-400/40" },
  active: { dot: "bg-amber-400", text: "text-amber-300", glow: "from-amber-500/15", ring: "ring-amber-400/40" },
  done: { dot: "bg-emerald-400", text: "text-emerald-300", glow: "from-emerald-500/15", ring: "ring-emerald-400/40" },
  parked: { dot: "bg-slate-400", text: "text-slate-300", glow: "from-slate-500/10", ring: "ring-slate-400/30" },
} as const satisfies Record<ColumnCategory, { dot: string; text: string; glow: string; ring: string }>;

export const PRIORITY_STYLE = {
  P0: "bg-rose-500/20 text-rose-200 ring-rose-400/40",
  P1: "bg-orange-500/15 text-orange-200 ring-orange-400/30",
  P2: "bg-sky-500/10 text-sky-200 ring-sky-400/20",
  P3: "bg-white/5 text-slate-300 ring-white/10",
} as const satisfies Record<Priority, string>;

export const PRIORITY_LABEL = {
  P0: "Urgent",
  P1: "High",
  P2: "Normal",
  P3: "Low",
} as const satisfies Record<Priority, string>;

export const STALE_DAYS = 14;

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

export function relativeTime(iso: string): string {
  const diffSec = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diffSec);
  if (abs < 60) return "just now";
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86_400 * 30) return rtf.format(Math.round(diffSec / 86_400), "day");
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
