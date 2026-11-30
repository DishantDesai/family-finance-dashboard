import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { env } from "./env.js";
import { requireApiKey } from "./auth.js";
import type { AppEnv } from "./http.js";
import { projectRoutes } from "./routes/projects.js";
import { itemRoutes } from "./routes/items.js";

/** Runtime-agnostic app: index.ts serves it on Node; a Lambda/edge adapter can wrap the same export. */
export const app = new Hono<AppEnv>();

app.use("*", logger());
app.use("*", cors({ origin: env.CORS_ORIGINS, allowHeaders: ["Authorization", "Content-Type"] }));

app.get("/health", (c) => c.json({ ok: true }));

app.get("/v1/whoami", requireApiKey, (c) => c.json({ data: { workspaceId: c.get("workspaceId").toHexString() } }));
app.use("/v1/projects/*", requireApiKey);
app.use("/v1/projects", requireApiKey);
app.route("/v1/projects", projectRoutes);
app.route("/v1/projects", itemRoutes);

app.notFound((c) => c.json({ error: { message: "Not found" } }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: { message: err.message } }, err.status);
  }
  console.error("[projectboard] unhandled", err instanceof Error ? err.message : err);
  return c.json({ error: { message: "Internal server error" } }, 500);
});
