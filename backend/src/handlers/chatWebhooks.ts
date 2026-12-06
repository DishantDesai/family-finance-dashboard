import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { getTelegramChannel, type MessagingChannel, type WebhookRequest } from "../channels";
import { routeEvent, type BotSteps } from "../bot/router";
import { liveSteps } from "../bot/steps";
import { log, logError } from "../bot/log";
import { claimChatEvent } from "../models/ProcessedChatEvent";
import { dbConnect } from "../utils/dbConnect";

/**
 * Webhooks the chat apps call for every message. Kept separate from the
 * dashboard API: no CORS, and authenticated by the chat app's own secret
 * instead of anything the browser sends.
 */

const ok = { statusCode: 200, body: "ok" };

function toWebhookRequest(event: APIGatewayProxyEventV2): WebhookRequest {
  const raw = event.body ?? "";
  return {
    headers: event.headers ?? {},
    body: event.isBase64Encoded ? Buffer.from(raw, "base64").toString("utf8") : raw,
  };
}

async function handleWebhook(
  channel: MessagingChannel,
  event: APIGatewayProxyEventV2,
  steps: BotSteps,
) {
  const req = toWebhookRequest(event);

  // 1. Only the real chat app knows the secret. Anyone else gets 401 and nothing runs.
  if (!channel.verifyRequest(req)) {
    log("chat_webhook_rejected", { channel: channel.kind });
    return { statusCode: 401, body: "unauthorized" };
  }

  let body: unknown;
  try {
    body = JSON.parse(req.body);
  } catch {
    return ok; // Malformed but authentic: nothing to do, and retrying won't help.
  }

  await dbConnect();

  for (const inbound of channel.parseInbound(body)) {
    // 2. Drop retried deliveries so nothing is saved twice.
    if (!(await claimChatEvent(channel.kind, inbound.eventId))) {
      log("chat_event_duplicate", { channel: channel.kind, eventId: inbound.eventId });
      continue;
    }
    try {
      // 3. Family-only gate, then the right step.
      await routeEvent(channel, inbound, steps);
    } catch (err) {
      logError("chat_event_failed", err, { channel: channel.kind, eventId: inbound.eventId });
      // Answer 200 anyway: the event is already claimed, so a retry would be
      // skipped. The entry step tells the user in chat when saving fails.
    }
  }

  // 4. Always answer quickly with 200 so the chat app doesn't keep retrying.
  return ok;
}

export async function telegram(event: APIGatewayProxyEventV2) {
  try {
    return await handleWebhook(getTelegramChannel(), event, liveSteps);
  } catch (err) {
    // e.g. database unreachable: let Telegram retry later.
    logError("chat_webhook_error", err, { channel: "telegram" });
    return { statusCode: 500, body: "error" };
  }
}
