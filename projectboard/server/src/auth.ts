import { createHash, randomBytes } from "node:crypto";
import { createMiddleware } from "hono/factory";
import { collections } from "./db.js";
import { fail, type AppEnv } from "./http.js";

const KEY_PREFIX = "pb_";

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateKey(): { key: string; prefix: string } {
  const key = KEY_PREFIX + randomBytes(24).toString("base64url");
  return { key, prefix: key.slice(0, 10) };
}

/** Bearer API key → workspace. Every route below /v1 is scoped to that workspace. */
export const requireApiKey = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header("authorization") ?? "";
  const key = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!key.startsWith(KEY_PREFIX)) fail(401, "Missing or malformed API key");

  const { apiKeys } = await collections();
  const found = await apiKeys.findOneAndUpdate(
    { keyHash: hashKey(key) },
    { $set: { lastUsedAt: new Date() } },
    { projection: { workspaceId: 1 } },
  );
  if (!found) fail(401, "Invalid API key");

  c.set("workspaceId", found.workspaceId);
  await next();
});
