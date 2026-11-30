import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { ensureIndexes } from "./db.js";
import { env } from "./env.js";

ensureIndexes().catch((err: unknown) => {
  console.error("[projectboard] could not ensure indexes:", err instanceof Error ? err.message : err);
});

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`[projectboard] API listening on http://localhost:${info.port}`);
});
