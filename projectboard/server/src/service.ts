import { ObjectId } from "mongodb";
import { collections } from "./db.js";
import { fail } from "./http.js";
import type {
  Actor,
  ColumnCategory,
  EventDoc,
  EventPayload,
  ItemDoc,
  ProjectDoc,
} from "./schemas.js";

const DEFAULT_ACTOR: Actor = { kind: "user" };
const RANK_GAP = 1024;

/* ---------------------------- serialization ---------------------------- */

export function serializeProject(p: ProjectDoc) {
  return {
    id: p._id.toHexString(),
    key: p.key,
    name: p.name,
    description: p.description,
    color: p.color,
    columns: p.columns,
    archived: p.archived,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function serializeItem(project: ProjectDoc, i: ItemDoc, openQuestions = 0) {
  return {
    id: i._id.toHexString(),
    ref: `${project.key}-${i.number}`,
    number: i.number,
    title: i.title,
    summary: i.summary,
    status: i.status,
    priority: i.priority,
    tags: i.tags,
    dependsOn: i.dependsOn,
    codeRefs: i.codeRefs,
    rank: i.rank,
    openQuestions,
    createdAt: i.createdAt,
    updatedAt: i.updatedAt,
    lastActivityAt: i.lastActivityAt,
  };
}

export function serializeEvent(project: ProjectDoc, e: EventDoc) {
  const { _id, workspaceId: _w, projectId: _p, itemId, itemNumber, ...rest } = e;
  return {
    ...rest,
    id: _id.toHexString(),
    itemId: itemId.toHexString(),
    itemRef: `${project.key}-${itemNumber}`,
  };
}

/* ------------------------------- lookups ------------------------------- */

export async function getProject(workspaceId: ObjectId, key: string): Promise<ProjectDoc> {
  const { projects } = await collections();
  const project = await projects.findOne({ workspaceId, key: key.toUpperCase() });
  if (!project) fail(404, `Project ${key} not found`);
  return project;
}

/** Accepts "12" or "KEY-12". */
export function parseItemNumber(project: ProjectDoc, raw: string): number {
  const m = /^(?:([A-Za-z][A-Za-z0-9]*)-)?(\d+)$/.exec(raw.trim());
  if (!m || (m[1] && m[1].toUpperCase() !== project.key)) fail(400, `"${raw}" is not an item of ${project.key}`);
  return Number(m[2]);
}

export async function getItem(project: ProjectDoc, raw: string): Promise<ItemDoc> {
  const { items } = await collections();
  const number = parseItemNumber(project, raw);
  const item = await items.findOne({ projectId: project._id, number });
  if (!item) fail(404, `${project.key}-${number} not found`);
  return item;
}

export function columnCategory(project: ProjectDoc, status: string): ColumnCategory | undefined {
  return project.columns.find((c) => c.id === status)?.category;
}

export function assertStatus(project: ProjectDoc, status: string) {
  if (!project.columns.some((c) => c.id === status)) {
    fail(422, `Unknown status "${status}". Columns: ${project.columns.map((c) => c.id).join(", ")}`);
  }
}

export async function bottomRank(projectId: ObjectId, status: string): Promise<number> {
  const { items } = await collections();
  const last = await items.find({ projectId, status }).sort({ rank: -1 }).limit(1).next();
  return (last?.rank ?? 0) + RANK_GAP;
}

/* ------------------------------- events -------------------------------- */

export async function appendEvent(
  project: ProjectDoc,
  item: Pick<ItemDoc, "_id" | "number">,
  payload: EventPayload,
  actor: Actor = DEFAULT_ACTOR,
): Promise<EventDoc> {
  const { events, items } = await collections();
  const now = new Date();
  const doc = {
    ...payload,
    _id: new ObjectId(),
    workspaceId: project.workspaceId,
    projectId: project._id,
    itemId: item._id,
    itemNumber: item.number,
    actor,
    createdAt: now,
  } as EventDoc;
  await events.insertOne(doc);
  await items.updateOne({ _id: item._id }, { $set: { lastActivityAt: now } });
  return doc;
}

export async function openQuestionCounts(projectId: ObjectId): Promise<Map<string, number>> {
  const { events } = await collections();
  const rows = await events
    .aggregate<{ _id: ObjectId; n: number }>([
      { $match: { projectId, type: "question", resolvedAt: null } },
      { $group: { _id: "$itemId", n: { $sum: 1 } } },
    ])
    .toArray();
  return new Map(rows.map((r) => [r._id.toHexString(), r.n]));
}

/** Pull "KEY-12" references for this project out of free text (commit messages, notes). */
export function extractRefs(projectKey: string, text: string): number[] {
  const re = new RegExp(`\\b${projectKey}-(\\d+)\\b`, "gi");
  return [...new Set([...text.matchAll(re)].map((m) => Number(m[1])))];
}
