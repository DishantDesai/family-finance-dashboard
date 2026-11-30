import { Hono } from "hono";
import { ObjectId, type Filter } from "mongodb";
import { collections } from "../db.js";
import { fail, parseOrFail, readBody, type AppEnv } from "../http.js";
import {
  appendEvent,
  assertStatus,
  bottomRank,
  getItem,
  getProject,
  openQuestionCounts,
  serializeEvent,
  serializeItem,
} from "../service.js";
import {
  eventCreateSchema,
  itemCreateSchema,
  itemListQuerySchema,
  itemUpdateSchema,
  resolveQuestionSchema,
  type EventPayload,
  type ItemDoc,
} from "../schemas.js";

/** Mounted at /v1/projects/:key — every handler resolves the project from the path first. */
export const itemRoutes = new Hono<AppEnv>();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

itemRoutes.get("/:key/items", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const q = parseOrFail(itemListQuerySchema, c.req.query());
  const filter: Filter<ItemDoc> = { projectId: project._id };
  if (q.status) filter.status = q.status;
  if (q.priority) filter.priority = q.priority;
  if (q.tag) filter.tags = q.tag.toLowerCase();
  if (q.q) {
    const re = new RegExp(escapeRegex(q.q), "i");
    filter.$or = [{ title: re }, { summary: re }];
  }
  const { items } = await collections();
  const [list, openCounts] = await Promise.all([
    items.find(filter).sort({ rank: 1 }).limit(q.limit).toArray(),
    openQuestionCounts(project._id),
  ]);
  return c.json({
    data: list.map((i) => serializeItem(project, i, openCounts.get(i._id.toHexString()) ?? 0)),
  });
});

itemRoutes.post("/:key/items", async (c) => {
  const workspaceId = c.get("workspaceId");
  const project = await getProject(workspaceId, c.req.param("key"));
  const body = await readBody(c, itemCreateSchema);
  const status = body.status ?? project.columns[0]?.id ?? "idea";
  assertStatus(project, status);

  const { projects, items } = await collections();
  const counter = await projects.findOneAndUpdate(
    { _id: project._id },
    { $inc: { nextNumber: 1 }, $set: { updatedAt: new Date() } },
    { returnDocument: "before", projection: { nextNumber: 1 } },
  );
  if (!counter) fail(404, "Project not found");

  const now = new Date();
  const doc: ItemDoc = {
    _id: new ObjectId(),
    workspaceId,
    projectId: project._id,
    number: counter.nextNumber,
    title: body.title,
    summary: body.summary,
    status,
    priority: body.priority,
    tags: body.tags,
    dependsOn: body.dependsOn,
    codeRefs: body.codeRefs,
    rank: await bottomRank(project._id, status),
    createdAt: now,
    updatedAt: now,
    lastActivityAt: now,
  };
  await items.insertOne(doc);
  await appendEvent(project, doc, { type: "created" }, body.actor);
  return c.json({ data: serializeItem(project, doc) }, 201);
});

itemRoutes.get("/:key/items/:ref", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const item = await getItem(project, c.req.param("ref"));
  const { events } = await collections();
  const timeline = await events.find({ itemId: item._id }).sort({ createdAt: 1 }).toArray();
  const open = timeline.filter((e) => e.type === "question" && e.resolvedAt === null).length;
  return c.json({
    data: { ...serializeItem(project, item, open), timeline: timeline.map((e) => serializeEvent(project, e)) },
  });
});

itemRoutes.patch("/:key/items/:ref", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const item = await getItem(project, c.req.param("ref"));
  const { actor, ...body } = await readBody(c, itemUpdateSchema);

  const set: Partial<ItemDoc> = {};
  const edited: string[] = [];
  for (const field of ["title", "summary", "priority", "tags", "dependsOn", "codeRefs"] as const) {
    const value = body[field];
    if (value !== undefined && JSON.stringify(value) !== JSON.stringify(item[field])) {
      Object.assign(set, { [field]: value });
      edited.push(field);
    }
  }
  if (body.dependsOn?.includes(item.number)) fail(422, "An item cannot depend on itself");

  const statusChanged = body.status !== undefined && body.status !== item.status;
  if (statusChanged && body.status) {
    assertStatus(project, body.status);
    set.status = body.status;
    set.rank = body.rank ?? (await bottomRank(project._id, body.status));
  } else if (body.rank !== undefined) {
    set.rank = body.rank;
  }

  if (Object.keys(set).length === 0) {
    return c.json({ data: serializeItem(project, item) });
  }

  const { items } = await collections();
  const updated = await items.findOneAndUpdate(
    { _id: item._id },
    { $set: { ...set, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) fail(404, "Item not found");

  if (statusChanged && body.status) {
    await appendEvent(project, item, { type: "status_changed", from: item.status, to: body.status }, actor);
  }
  if (edited.length) await appendEvent(project, item, { type: "edited", fields: edited }, actor);

  const open = (await openQuestionCounts(project._id)).get(item._id.toHexString()) ?? 0;
  return c.json({ data: serializeItem(project, updated, open) });
});

itemRoutes.delete("/:key/items/:ref", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const item = await getItem(project, c.req.param("ref"));
  const { items, events } = await collections();
  await Promise.all([items.deleteOne({ _id: item._id }), events.deleteMany({ itemId: item._id })]);
  return c.json({ data: { deleted: `${project.key}-${item.number}` } });
});

itemRoutes.post("/:key/items/:ref/events", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const item = await getItem(project, c.req.param("ref"));
  const { actor, ...body } = await readBody(c, eventCreateSchema);
  const payload: EventPayload =
    body.type === "question" ? { ...body, resolution: null, resolvedAt: null } : body;
  const event = await appendEvent(project, item, payload, actor);
  return c.json({ data: serializeEvent(project, event) }, 201);
});

itemRoutes.post("/:key/questions/:eventId/resolve", async (c) => {
  const project = await getProject(c.get("workspaceId"), c.req.param("key"));
  const body = await readBody(c, resolveQuestionSchema);
  const eventId = c.req.param("eventId");
  if (!ObjectId.isValid(eventId)) fail(400, "Invalid question id");
  const { events, items } = await collections();
  const now = new Date();
  const updated = await events.findOneAndUpdate(
    { _id: new ObjectId(eventId), projectId: project._id, type: "question" },
    { $set: { resolution: body.resolution, resolvedAt: now } },
    { returnDocument: "after" },
  );
  if (!updated) fail(404, "Question not found");
  await items.updateOne({ _id: updated.itemId }, { $set: { lastActivityAt: now } });
  return c.json({ data: serializeEvent(project, updated) });
});
