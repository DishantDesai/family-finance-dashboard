import { Hono } from "hono";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { collections } from "../db.js";
import { fail, parseOrFail, readBody, type AppEnv } from "../http.js";
import { buildBrief, splitNextUp } from "../brief.js";
import {
  appendEvent,
  extractRefs,
  getProject,
  openQuestionCounts,
  serializeEvent,
  serializeItem,
  serializeProject,
} from "../service.js";
import {
  DEFAULT_COLUMNS,
  commitSchema,
  projectCreateSchema,
  projectUpdateSchema,
  type ProjectDoc,
} from "../schemas.js";

export const projectRoutes = new Hono<AppEnv>();

projectRoutes.get("/", async (c) => {
  const { projects, items } = await collections();
  const workspaceId = c.get("workspaceId");
  const includeArchived = c.req.query("archived") === "true";
  const list = await projects
    .find({ workspaceId, ...(includeArchived ? {} : { archived: false }) })
    .sort({ updatedAt: -1 })
    .toArray();
  const counts = await items
    .aggregate<{ _id: ObjectId; n: number }>([
      { $match: { workspaceId } },
      { $group: { _id: "$projectId", n: { $sum: 1 } } },
    ])
    .toArray();
  const countMap = new Map(counts.map((r) => [r._id.toHexString(), r.n]));
  return c.json({
    data: list.map((p) => ({ ...serializeProject(p), itemCount: countMap.get(p._id.toHexString()) ?? 0 })),
  });
});

projectRoutes.post("/", async (c) => {
  const body = await readBody(c, projectCreateSchema);
  const { projects } = await collections();
  const now = new Date();
  const doc: ProjectDoc = {
    _id: new ObjectId(),
    workspaceId: c.get("workspaceId"),
    key: body.key,
    name: body.name,
    description: body.description,
    color: body.color,
    columns: body.columns ?? DEFAULT_COLUMNS.map((col) => ({ ...col })),
    nextNumber: 1,
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  assertUniqueColumnIds(doc.columns);
  try {
    await projects.insertOne(doc);
  } catch (err) {
    if (isDuplicateKey(err)) fail(409, `Project key ${body.key} is already taken`);
    throw err;
  }
  return c.json({ data: serializeProject(doc) }, 201);
});

projectRoutes.get("/:key", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  return c.json({ data: serializeProject(project) });
});

projectRoutes.patch("/:key", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const body = await readBody(c, projectUpdateSchema);
  const { projects, items } = await collections();

  if (body.columns) {
    assertUniqueColumnIds(body.columns);
    const kept = new Set(body.columns.map((col) => col.id));
    const removed = project.columns.filter((col) => !kept.has(col.id)).map((col) => col.id);
    if (removed.length) {
      const stranded = await items.countDocuments({ projectId: project._id, status: { $in: removed } });
      if (stranded > 0) {
        fail(409, `Move the ${stranded} item(s) out of ${removed.join(", ")} before removing those columns`);
      }
    }
  }

  const updated = await projects.findOneAndUpdate(
    { _id: project._id },
    { $set: { ...body, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) fail(404, "Project not found");
  return c.json({ data: serializeProject(updated) });
});

/** Permanent. Requires ?confirm=<KEY> so a stray call can't wipe a project. */
projectRoutes.delete("/:key", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  if (c.req.query("confirm") !== project.key) fail(400, `Pass ?confirm=${project.key} to delete this project`);
  const { projects, items, events } = await collections();
  await Promise.all([
    events.deleteMany({ projectId: project._id }),
    items.deleteMany({ projectId: project._id }),
    projects.deleteOne({ _id: project._id }),
  ]);
  return c.json({ data: { deleted: project.key } });
});

projectRoutes.get("/:key/brief", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  return c.json({ data: await buildBrief(project) });
});

projectRoutes.get("/:key/next", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const { items } = await collections();
  const [all, openCounts] = await Promise.all([
    items.find({ projectId: project._id }).toArray(),
    openQuestionCounts(project._id),
  ]);
  const { ready, blocked } = splitNextUp(project, all);
  const ser = (i: (typeof all)[number]) =>
    serializeItem(project, i, openCounts.get(i._id.toHexString()) ?? 0);
  return c.json({
    data: {
      ready: ready.map(ser),
      blocked: blocked.map((b) => ({ ...ser(b.item), waitingOn: b.waitingOn })),
    },
  });
});

const activityQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  before: z.coerce.date().optional(),
});

projectRoutes.get("/:key/activity", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const q = parseOrFail(activityQuery, c.req.query());
  const { events } = await collections();
  const list = await events
    .find({ projectId: project._id, ...(q.before ? { createdAt: { $lt: q.before } } : {}) })
    .sort({ createdAt: -1 })
    .limit(q.limit)
    .toArray();
  return c.json({ data: list.map((e) => serializeEvent(project, e)) });
});

/** Called by a git post-commit hook: links the commit to every `KEY-n` it mentions. */
projectRoutes.post("/:key/commits", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const body = await readBody(c, commitSchema);
  const numbers = extractRefs(project.key, body.message);
  if (numbers.length === 0) return c.json({ data: { linked: [] } });

  const { items, events } = await collections();
  const found = await items.find({ projectId: project._id, number: { $in: numbers } }).toArray();
  const linked: string[] = [];
  for (const item of found) {
    // Idempotent: re-running the hook (or amending without changing the sha) must not duplicate.
    const exists = await events.findOne({ itemId: item._id, type: "commit", sha: body.sha });
    if (exists) continue;
    await appendEvent(
      project,
      item,
      { type: "commit", sha: body.sha, message: body.message, branch: body.branch },
      body.actor ?? { kind: "git" },
    );
    linked.push(`${project.key}-${item.number}`);
  }
  return c.json({ data: { linked } });
});

function assertUniqueColumnIds(columns: { id: string }[]) {
  const ids = columns.map((col) => col.id);
  if (new Set(ids).size !== ids.length) fail(422, "Column ids must be unique");
}

function isDuplicateKey(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code: unknown }).code === 11000;
}
