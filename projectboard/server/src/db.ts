import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";
import type { ApiKeyDoc, EventDoc, ItemDoc, ProjectDoc, WorkspaceDoc } from "./schemas.js";

// Cached across invocations so the same process (or warm Lambda) reuses one connection pool.
let clientPromise: Promise<MongoClient> | null = null;

async function getDb(): Promise<Db> {
  clientPromise ??= MongoClient.connect(env.MONGODB_URI, { maxPoolSize: 10 }).catch((err: unknown) => {
    clientPromise = null;
    throw err;
  });
  const client = await clientPromise;
  return client.db(env.MONGODB_DB);
}

export async function collections() {
  const db = await getDb();
  return {
    workspaces: db.collection<WorkspaceDoc>("workspaces"),
    apiKeys: db.collection<ApiKeyDoc>("apiKeys"),
    projects: db.collection<ProjectDoc>("projects"),
    items: db.collection<ItemDoc>("items"),
    events: db.collection<EventDoc>("events"),
  };
}

export async function ensureIndexes() {
  const c = await collections();
  await Promise.all([
    c.apiKeys.createIndex({ keyHash: 1 }, { unique: true }),
    c.projects.createIndex({ workspaceId: 1, key: 1 }, { unique: true }),
    c.items.createIndex({ projectId: 1, number: 1 }, { unique: true }),
    c.items.createIndex({ projectId: 1, status: 1, rank: 1 }),
    c.items.createIndex({ projectId: 1, title: "text", summary: "text" }),
    c.events.createIndex({ itemId: 1, createdAt: 1 }),
    c.events.createIndex({ projectId: 1, createdAt: -1 }),
    c.events.createIndex({ projectId: 1, type: 1, resolvedAt: 1 }),
  ]);
}
