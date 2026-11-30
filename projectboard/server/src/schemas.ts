import { z } from "zod";
import type { ObjectId } from "mongodb";

/* ------------------------------------------------------------------ */
/* Columns: every project defines its own, but each column maps to a   */
/* fixed *category* so briefs, staleness and "next up" work no matter  */
/* what the columns are called.                                         */
/* ------------------------------------------------------------------ */

export const COLUMN_CATEGORIES = ["triage", "discussion", "todo", "active", "done", "parked"] as const;
export type ColumnCategory = (typeof COLUMN_CATEGORIES)[number];

export const columnSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z][a-z0-9_]{0,31}$/, "Column id must be lowercase letters, digits or _"),
  name: z.string().min(1).max(40),
  category: z.enum(COLUMN_CATEGORIES),
});
export type Column = z.infer<typeof columnSchema>;

export const DEFAULT_COLUMNS = [
  { id: "idea", name: "Ideas", category: "triage" },
  { id: "discussion", name: "In discussion", category: "discussion" },
  { id: "planned", name: "Planned", category: "todo" },
  { id: "in_progress", name: "In progress", category: "active" },
  { id: "done", name: "Done", category: "done" },
  { id: "parked", name: "Parked", category: "parked" },
] as const satisfies readonly Column[];

export const PRIORITIES = ["P0", "P1", "P2", "P3"] as const;
export type Priority = (typeof PRIORITIES)[number];

/* ------------------------------------------------------------------ */
/* Documents                                                            */
/* ------------------------------------------------------------------ */

export interface WorkspaceDoc {
  _id: ObjectId;
  name: string;
  createdAt: Date;
}

export interface ApiKeyDoc {
  _id: ObjectId;
  workspaceId: ObjectId;
  name: string;
  prefix: string;
  keyHash: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

export interface ProjectDoc {
  _id: ObjectId;
  workspaceId: ObjectId;
  key: string;
  name: string;
  description: string;
  color: string;
  columns: Column[];
  nextNumber: number;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ItemDoc {
  _id: ObjectId;
  workspaceId: ObjectId;
  projectId: ObjectId;
  number: number;
  title: string;
  summary: string;
  status: string;
  priority: Priority;
  tags: string[];
  dependsOn: number[];
  codeRefs: string[];
  rank: number;
  createdAt: Date;
  updatedAt: Date;
  lastActivityAt: Date;
}

export const ACTOR_KINDS = ["user", "agent", "git", "system"] as const;
export const actorSchema = z.object({
  kind: z.enum(ACTOR_KINDS),
  name: z.string().max(80).optional(),
});
export type Actor = z.infer<typeof actorSchema>;

/** Event payloads, discriminated on `type`. Stored append-only. */
export type EventPayload =
  | { type: "created" }
  | { type: "status_changed"; from: string; to: string }
  | { type: "edited"; fields: string[] }
  | { type: "decision"; decision: string; rationale: string; rejected: string[] }
  | { type: "session_note"; summary: string; next: string }
  | { type: "question"; question: string; resolution: string | null; resolvedAt: Date | null }
  | { type: "comment"; text: string }
  | { type: "commit"; sha: string; message: string; branch: string | null };

export type EventType = EventPayload["type"];

export type EventDoc = EventPayload & {
  _id: ObjectId;
  workspaceId: ObjectId;
  projectId: ObjectId;
  itemId: ObjectId;
  itemNumber: number;
  actor: Actor;
  createdAt: Date;
};

/* ------------------------------------------------------------------ */
/* Request bodies                                                       */
/* ------------------------------------------------------------------ */

const tag = z.string().trim().toLowerCase().min(1).max(32);

export const projectCreateSchema = z.object({
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9]{1,9}$/, "Project key must be 2-10 letters/digits, starting with a letter"),
  name: z.string().trim().min(1).max(80),
  description: z.string().max(2000).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6366f1"),
  columns: z.array(columnSchema).min(2).max(12).optional(),
});

export const projectUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().max(2000).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  columns: z.array(columnSchema).min(2).max(12).optional(),
  archived: z.boolean().optional(),
});

export const itemCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  summary: z.string().max(20_000).default(""),
  status: z.string().optional(),
  priority: z.enum(PRIORITIES).default("P2"),
  tags: z.array(tag).max(20).default([]),
  dependsOn: z.array(z.number().int().positive()).max(50).default([]),
  codeRefs: z.array(z.string().max(300)).max(100).default([]),
  actor: actorSchema.optional(),
});

export const itemUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  summary: z.string().max(20_000).optional(),
  status: z.string().optional(),
  priority: z.enum(PRIORITIES).optional(),
  tags: z.array(tag).max(20).optional(),
  dependsOn: z.array(z.number().int().positive()).max(50).optional(),
  codeRefs: z.array(z.string().max(300)).max(100).optional(),
  rank: z.number().finite().optional(),
  actor: actorSchema.optional(),
});

export const eventCreateSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("decision"),
    decision: z.string().trim().min(1).max(2000),
    rationale: z.string().max(5000).default(""),
    rejected: z.array(z.string().max(1000)).max(20).default([]),
    actor: actorSchema.optional(),
  }),
  z.object({
    type: z.literal("session_note"),
    summary: z.string().trim().min(1).max(5000),
    next: z.string().max(5000).default(""),
    actor: actorSchema.optional(),
  }),
  z.object({
    type: z.literal("question"),
    question: z.string().trim().min(1).max(2000),
    actor: actorSchema.optional(),
  }),
  z.object({
    type: z.literal("comment"),
    text: z.string().trim().min(1).max(10_000),
    actor: actorSchema.optional(),
  }),
]);

export const resolveQuestionSchema = z.object({
  resolution: z.string().trim().min(1).max(5000),
  actor: actorSchema.optional(),
});

export const commitSchema = z.object({
  sha: z.string().regex(/^[0-9a-f]{7,40}$/i),
  message: z.string().min(1).max(10_000),
  branch: z.string().max(200).nullable().default(null),
  actor: actorSchema.optional(),
});

export const itemListQuerySchema = z.object({
  status: z.string().optional(),
  priority: z.enum(PRIORITIES).optional(),
  tag: z.string().optional(),
  q: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});
