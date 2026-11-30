import { collections } from "./db.js";
import { columnCategory, openQuestionCounts, serializeEvent, serializeItem } from "./service.js";
import type { ItemDoc, ProjectDoc } from "./schemas.js";

const STALE_AFTER_DAYS = 14;
const PRIORITY_ORDER = { P0: 0, P1: 1, P2: 2, P3: 3 } as const;

function byPriorityThenRank(a: ItemDoc, b: ItemDoc) {
  return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.rank - b.rank;
}

/**
 * Items in a "todo" column, split into ones that can start now (every dependency is in a "done"
 * column) and ones still blocked. Ordered by priority, then by their position on the board.
 */
export function splitNextUp(project: ProjectDoc, all: ItemDoc[]) {
  const doneNumbers = new Set(
    all.filter((i) => columnCategory(project, i.status) === "done").map((i) => i.number),
  );
  const todo = all.filter((i) => columnCategory(project, i.status) === "todo").sort(byPriorityThenRank);
  const ready: ItemDoc[] = [];
  const blocked: { item: ItemDoc; waitingOn: number[] }[] = [];
  for (const item of todo) {
    const waitingOn = item.dependsOn.filter((n) => !doneNumbers.has(n));
    if (waitingOn.length === 0) ready.push(item);
    else blocked.push({ item, waitingOn });
  }
  return { ready, blocked };
}

export async function buildBrief(project: ProjectDoc) {
  const { items, events } = await collections();
  const [all, questions, sessions, openCounts] = await Promise.all([
    items.find({ projectId: project._id }).toArray(),
    events
      .find({ projectId: project._id, type: "question", resolvedAt: null })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray(),
    events.find({ projectId: project._id, type: "session_note" }).sort({ createdAt: -1 }).limit(5).toArray(),
    openQuestionCounts(project._id),
  ]);

  const ser = (i: ItemDoc) => serializeItem(project, i, openCounts.get(i._id.toHexString()) ?? 0);
  const inCategory = (cat: string) =>
    all.filter((i) => columnCategory(project, i.status) === cat).sort(byPriorityThenRank);

  const lastNoteByItem = new Map<string, (typeof sessions)[number]>();
  // Look further back for each active item's own latest note, not only the 5 most recent overall.
  const active = inCategory("active");
  if (active.length) {
    const notes = await events
      .aggregate<{ _id: unknown; doc: (typeof sessions)[number] }>([
        { $match: { itemId: { $in: active.map((i) => i._id) }, type: "session_note" } },
        { $sort: { createdAt: -1 } },
        { $group: { _id: "$itemId", doc: { $first: "$$ROOT" } } },
      ])
      .toArray();
    for (const n of notes) lastNoteByItem.set(n.doc.itemId.toHexString(), n.doc);
  }

  const staleCutoff = Date.now() - STALE_AFTER_DAYS * 86_400_000;
  const { ready, blocked } = splitNextUp(project, all);

  return {
    project: { key: project.key, name: project.name },
    generatedAt: new Date(),
    counts: project.columns.map((c) => ({
      status: c.id,
      name: c.name,
      count: all.filter((i) => i.status === c.id).length,
    })),
    active: active.map((i) => {
      const note = lastNoteByItem.get(i._id.toHexString());
      return { ...ser(i), lastSessionNote: note ? serializeEvent(project, note) : null };
    }),
    discussion: inCategory("discussion").map(ser),
    openQuestions: questions.map((q) => serializeEvent(project, q)),
    stale: active.filter((i) => i.lastActivityAt.getTime() < staleCutoff).map(ser),
    recentSessions: sessions.map((s) => serializeEvent(project, s)),
    nextUp: ready.slice(0, 5).map(ser),
    blocked: blocked.slice(0, 10).map((b) => ({ ...ser(b.item), waitingOn: b.waitingOn })),
  };
}
