export const COLUMN_CATEGORIES = ["triage", "discussion", "todo", "active", "done", "parked"] as const;
export type ColumnCategory = (typeof COLUMN_CATEGORIES)[number];

export interface Column {
  id: string;
  name: string;
  category: ColumnCategory;
}

export interface Project {
  id: string;
  key: string;
  name: string;
  description: string;
  color: string;
  columns: Column[];
  archived: boolean;
  itemCount?: number;
}

export const PRIORITIES = ["P0", "P1", "P2", "P3"] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Item {
  id: string;
  ref: string;
  number: number;
  title: string;
  summary: string;
  status: string;
  priority: Priority;
  tags: string[];
  dependsOn: number[];
  codeRefs: string[];
  rank: number;
  openQuestions: number;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string;
}

export interface Actor {
  kind: "user" | "agent" | "git" | "system";
  name?: string;
}

interface EventBase {
  id: string;
  itemId: string;
  itemRef: string;
  actor: Actor;
  createdAt: string;
}

export type TimelineEvent = EventBase &
  (
    | { type: "created" }
    | { type: "status_changed"; from: string; to: string }
    | { type: "edited"; fields: string[] }
    | { type: "decision"; decision: string; rationale: string; rejected: string[] }
    | { type: "session_note"; summary: string; next: string }
    | { type: "question"; question: string; resolution: string | null; resolvedAt: string | null }
    | { type: "comment"; text: string }
    | { type: "commit"; sha: string; message: string; branch: string | null }
  );

export interface ItemDetail extends Item {
  timeline: TimelineEvent[];
}

export interface Brief {
  project: { key: string; name: string };
  counts: { status: string; name: string; count: number }[];
  active: (Item & { lastSessionNote: TimelineEvent | null })[];
  discussion: Item[];
  openQuestions: TimelineEvent[];
  stale: Item[];
  recentSessions: TimelineEvent[];
  nextUp: Item[];
  blocked: (Item & { waitingOn: number[] })[];
}

export type NewEvent =
  | { type: "decision"; decision: string; rationale: string; rejected: string[] }
  | { type: "session_note"; summary: string; next: string }
  | { type: "question"; question: string }
  | { type: "comment"; text: string };

export type ItemPatch = Partial<
  Pick<Item, "title" | "summary" | "status" | "priority" | "tags" | "dependsOn" | "codeRefs" | "rank">
>;
