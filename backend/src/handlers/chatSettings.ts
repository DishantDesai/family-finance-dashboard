import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { z } from "zod";
import { getTelegramChannel } from "../channels";
import { CHAT_CHANNELS, DEFAULT_HOUSEHOLD_ID, PERSON_OWNERS } from "../config/constants";
import { logError } from "../bot/log";
import { unlinkedOwners } from "../bot/setupFlow";
import { ChatConnection } from "../models/ChatConnection";
import { createLinkCode } from "../models/ChatLinkCode";
import { ChatMember } from "../models/ChatMember";
import { dbConnect } from "../utils/dbConnect";
import { error, success } from "../utils/response";

/**
 * Dashboard Settings → Chat bot (FFD-35 backend for the FFD-34 screen).
 *
 *   GET    /chat/settings          status, group name, who is linked
 *   POST   /chat/connect           { channel, owner } → "add to group" link
 *   POST   /chat/disconnect        bot leaves the group
 *   DELETE /chat/members/{owner}   remove a wrong "who is who" link
 *
 * Single household for now (FFD-38 adds tenants; FFD-41 adds login).
 */

const householdId = DEFAULT_HOUSEHOLD_ID;
const ConnectBody = z.object({
  channel: z.enum(CHAT_CHANNELS),
  owner: z.enum(PERSON_OWNERS),
});
const OwnerParam = z.enum(PERSON_OWNERS);

function badRequest(err: z.ZodError, field = "body") {
  return error(err.issues.map((i) => `${i.path.join(".") || field}: ${i.message}`).join("; "), 400);
}

export async function getSettings() {
  try {
    await dbConnect();
    const [connection, members] = await Promise.all([
      ChatConnection.findOne({ householdId }).lean(),
      ChatMember.find({ householdId }, { owner: 1, displayName: 1, linkedAt: 1, channel: 1 }).sort({ owner: 1 }).lean(),
    ]);
    const channel = connection?.channel ?? "telegram";
    return success({
      availableChannels: ["telegram"],
      channel,
      status: connection?.status ?? "not_set_up",
      chatTitle: connection?.chatTitle ?? "",
      connectedAt: connection?.connectedAt ?? null,
      members: members
        .filter((m) => m.channel === channel)
        .map((m) => ({ owner: m.owner, displayName: m.displayName, linkedAt: m.linkedAt })),
      unlinked: await unlinkedOwners(householdId, channel),
    });
  } catch (err) {
    logError("chat_settings_failed", err);
    return error("Failed to load chat settings");
  }
}

export async function connect(event: APIGatewayProxyEventV2) {
  const body = ConnectBody.safeParse(JSON.parse(event.body ?? "{}"));
  if (!body.success) return badRequest(body.error);
  if (body.data.channel !== "telegram") return error("WhatsApp isn't available yet.", 400);

  try {
    await dbConnect();
    const telegram = getTelegramChannel();

    // Make sure Telegram sends messages to the deployed webhook. Telegram needs
    // a public https address: TELEGRAM_WEBHOOK_URL if set (so this also works
    // from a dashboard running against the local backend), else this API's own.
    const domain = event.requestContext.domainName;
    const local = /^(localhost|127\.0\.0\.1)/.test(domain);
    const url = process.env.TELEGRAM_WEBHOOK_URL || (local ? "" : `https://${domain}/webhooks/telegram`);
    if (url) {
      if ((await telegram.webhookUrl()) !== url) await telegram.setWebhook(url);
      await telegram.requestGroupAdminRights();
    }

    const code = await createLinkCode({ purpose: "connect_group", channel: "telegram", owner: body.data.owner });
    await ChatConnection.updateOne(
      { householdId, status: { $ne: "connected" } },
      { $set: { channel: "telegram", status: "pending" } },
      { upsert: false },
    );
    if (!(await ChatConnection.exists({ householdId }))) {
      await ChatConnection.create({ householdId, channel: "telegram", status: "pending" });
    }

    const username = await telegram.botUsername();
    return success({
      // Opens Telegram, asks which group to add the bot to (as admin, so it can read messages).
      link: `https://t.me/${username}?startgroup=${code.code}&admin=manage_chat`,
      botUsername: username,
      expiresAt: code.expiresAt,
      webhookConfigured: Boolean(url),
    });
  } catch (err) {
    logError("chat_connect_failed", err);
    return error("Couldn't start the Telegram setup. Please try again.");
  }
}

export async function disconnect() {
  try {
    await dbConnect();
    const connection = await ChatConnection.findOne({ householdId });
    if (!connection || connection.status === "disconnected") return success({ status: "disconnected" });
    if (connection.chatId && connection.channel === "telegram") {
      await getTelegramChannel().leaveChat(connection.chatId).catch((err) => logError("chat_leave_failed", err));
    }
    connection.status = "disconnected";
    await connection.save();
    return success({ status: "disconnected" });
  } catch (err) {
    logError("chat_disconnect_failed", err);
    return error("Failed to disconnect");
  }
}

export async function unlinkMember(event: APIGatewayProxyEventV2) {
  const owner = OwnerParam.safeParse(event.pathParameters?.owner);
  if (!owner.success) return badRequest(owner.error, "owner");
  try {
    await dbConnect();
    const result = await ChatMember.deleteMany({ householdId, owner: owner.data });
    return success({ owner: owner.data, removed: result.deletedCount });
  } catch (err) {
    logError("chat_unlink_failed", err);
    return error("Failed to unlink");
  }
}
