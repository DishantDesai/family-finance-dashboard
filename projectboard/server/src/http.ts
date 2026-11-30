import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ObjectId } from "mongodb";
import type { z } from "zod";

export type AppEnv = { Variables: { workspaceId: ObjectId } };
export type AppContext = Context<AppEnv>;

export function fail(status: 400 | 401 | 404 | 409 | 422, message: string): never {
  throw new HTTPException(status, { message });
}

export async function readBody<S extends z.ZodType>(c: AppContext, schema: S): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    fail(400, "Request body must be JSON");
  }
  return parseOrFail(schema, raw);
}

export function parseOrFail<S extends z.ZodType>(schema: S, raw: unknown): z.output<S> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fail(422, issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid request");
  }
  return parsed.data;
}
