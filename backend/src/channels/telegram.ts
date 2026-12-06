import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type {
  ChatButton,
  ChatSender,
  InboundEvent,
  MessagingChannel,
  OutgoingMessage,
  SentMessage,
  WebhookRequest,
} from "./types";

/**
 * Telegram Bot API adapter. Uses plain HTTPS calls (no SDK) so the Lambda
 * bundle stays small. Docs: https://core.telegram.org/bots/api
 */

const SECRET_HEADER = "x-telegram-bot-api-secret-token";

// ── Inbound payload schemas (only the fields we use) ─────────────────────────

const UserSchema = z.object({
  id: z.number(),
  is_bot: z.boolean(),
  first_name: z.string(),
  last_name: z.string().optional(),
  username: z.string().optional(),
});

const ChatSchema = z.object({
  id: z.number(),
  type: z.enum(["private", "group", "supergroup", "channel"]),
  title: z.string().optional(),
});

const MessageSchema = z.object({
  message_id: z.number(),
  from: UserSchema.optional(),
  chat: ChatSchema,
  date: z.number(),
  text: z.string().optional(),
});

const UpdateSchema = z.object({
  update_id: z.number(),
  message: MessageSchema.optional(),
  callback_query: z
    .object({
      id: z.string(),
      from: UserSchema,
      message: z.object({ message_id: z.number(), chat: ChatSchema }).optional(),
      data: z.string().optional(),
    })
    .optional(),
  my_chat_member: z
    .object({
      chat: ChatSchema,
      from: UserSchema,
      date: z.number(),
      new_chat_member: z.object({ status: z.string() }),
    })
    .optional(),
});

type TgUser = z.infer<typeof UserSchema>;
type TgChat = z.infer<typeof ChatSchema>;

const TELEGRAM_RESPONSE = z.object({
  ok: z.boolean(),
  description: z.string().optional(),
  result: z.unknown().optional(),
});

// ── Helpers ──────────────────────────────────────────────────────────────────

function toSender(user: TgUser): ChatSender {
  const displayName = [user.first_name, user.last_name].filter(Boolean).join(" ");
  return { externalUserId: String(user.id), displayName };
}

/** Channels (broadcast) are not supported; supergroups count as groups. */
function toChatType(chat: TgChat): "private" | "group" | null {
  if (chat.type === "private") return "private";
  if (chat.type === "group" || chat.type === "supergroup") return "group";
  return null;
}

function toKeyboard(buttons: ChatButton[][] | undefined) {
  if (!buttons?.length) return undefined;
  return {
    inline_keyboard: buttons.map((row) =>
      row.map((b) => ({ text: b.label, callback_data: b.data })),
    ),
  };
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

// ── Adapter ──────────────────────────────────────────────────────────────────

export interface TelegramConfig {
  botToken: string;
  /** Sent to Telegram in setWebhook; Telegram echoes it on every call. */
  webhookSecret: string;
}

export class TelegramChannel implements MessagingChannel {
  readonly kind = "telegram" as const;

  constructor(private readonly config: TelegramConfig) {}

  verifyRequest(req: WebhookRequest): boolean {
    const header = Object.entries(req.headers).find(
      ([name]) => name.toLowerCase() === SECRET_HEADER,
    )?.[1];
    return typeof header === "string" && safeEqual(header, this.config.webhookSecret);
  }

  parseInbound(body: unknown): InboundEvent[] {
    const parsed = UpdateSchema.safeParse(body);
    if (!parsed.success) return [];
    const update = parsed.data;
    const eventId = String(update.update_id);

    if (update.message?.text && update.message.from && !update.message.from.is_bot) {
      const msg = update.message;
      const chatType = toChatType(msg.chat);
      if (!chatType || !msg.from) return [];
      return [
        {
          kind: "text",
          channel: this.kind,
          eventId,
          chatId: String(msg.chat.id),
          chatType,
          sender: toSender(msg.from),
          receivedAt: new Date(msg.date * 1000),
          messageId: String(msg.message_id),
          text: msg.text ?? "",
          chatTitle: msg.chat.title,
        },
      ];
    }

    if (update.callback_query?.message && update.callback_query.data) {
      const cb = update.callback_query;
      const chat = cb.message!.chat;
      const chatType = toChatType(chat);
      if (!chatType) return [];
      return [
        {
          kind: "button",
          channel: this.kind,
          eventId,
          chatId: String(chat.id),
          chatType,
          sender: toSender(cb.from),
          receivedAt: new Date(),
          callbackId: cb.id,
          messageId: String(cb.message!.message_id),
          data: cb.data!,
        },
      ];
    }

    if (update.my_chat_member) {
      const m = update.my_chat_member;
      const chatType = toChatType(m.chat);
      const status = m.new_chat_member.status;
      const change =
        status === "member" || status === "administrator"
          ? "added"
          : status === "left" || status === "kicked"
            ? "removed"
            : null;
      if (!chatType || !change) return [];
      return [
        {
          kind: "membership",
          channel: this.kind,
          eventId,
          chatId: String(m.chat.id),
          chatType,
          sender: toSender(m.from),
          receivedAt: new Date(m.date * 1000),
          change,
          chatTitle: m.chat.title ?? "",
        },
      ];
    }

    return [];
  }

  async send(chatId: string, message: OutgoingMessage): Promise<SentMessage> {
    const result = await this.call("sendMessage", {
      chat_id: chatId,
      text: message.text,
      reply_markup: toKeyboard(message.buttons),
      reply_parameters: message.replyToMessageId
        ? { message_id: Number(message.replyToMessageId), allow_sending_without_reply: true }
        : undefined,
    });
    const sent = z.object({ message_id: z.number() }).parse(result);
    return { messageId: String(sent.message_id) };
  }

  async edit(chatId: string, messageId: string, message: OutgoingMessage): Promise<void> {
    try {
      await this.call("editMessageText", {
        chat_id: chatId,
        message_id: Number(messageId),
        text: message.text,
        // Omitting reply_markup removes any existing buttons, which is what we want.
        reply_markup: toKeyboard(message.buttons),
      });
    } catch (err) {
      // A double tap can ask for the same text again; Telegram treats that as an error.
      if (err instanceof Error && err.message.includes("message is not modified")) return;
      throw err;
    }
  }

  async answerButton(callbackId: string, toast?: string): Promise<void> {
    await this.call("answerCallbackQuery", { callback_query_id: callbackId, text: toast });
  }

  async leaveChat(chatId: string): Promise<void> {
    await this.call("leaveChat", { chat_id: chatId });
  }

  private username: string | undefined;

  /** The bot's @username, needed to build "add to group" links. */
  async botUsername(): Promise<string> {
    if (!this.username) {
      const me = z.object({ username: z.string() }).parse(await this.call("getMe", {}));
      this.username = me.username;
    }
    return this.username;
  }

  /** Where Telegram currently sends updates ("" if nowhere). */
  async webhookUrl(): Promise<string> {
    const info = z.object({ url: z.string() }).parse(await this.call("getWebhookInfo", {}));
    return info.url;
  }

  /** Point Telegram at our webhook. Used by the setup backend (FFD-35). */
  async setWebhook(url: string): Promise<void> {
    await this.call("setWebhook", {
      url,
      secret_token: this.config.webhookSecret,
      allowed_updates: ["message", "callback_query", "my_chat_member"],
      drop_pending_updates: true,
    });
  }

  /**
   * Ask for admin rights by default when added to a group, so the bot can read
   * every message without the user turning off Group Privacy in BotFather.
   * Only `can_manage_chat` (the minimum any admin has) is requested; verify on
   * a live group in FFD-35 that this is enough for Telegram to grant admin.
   */
  async requestGroupAdminRights(): Promise<void> {
    await this.call("setMyDefaultAdministratorRights", {
      rights: {
        is_anonymous: false,
        can_manage_chat: true,
        can_delete_messages: false,
        can_manage_video_chats: false,
        can_restrict_members: false,
        can_promote_members: false,
        can_change_info: false,
        can_invite_users: false,
        can_post_stories: false,
        can_edit_stories: false,
        can_delete_stories: false,
      },
      for_channels: false,
    });
  }

  private async call(method: string, payload: Record<string, unknown>): Promise<unknown> {
    // URL contains the bot token: never log it or include it in thrown errors.
    const res = await fetch(`https://api.telegram.org/bot${this.config.botToken}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = TELEGRAM_RESPONSE.safeParse(await res.json().catch(() => null));
    if (!json.success || !json.data.ok) {
      const reason = json.success ? json.data.description : `HTTP ${res.status}`;
      throw new Error(`Telegram ${method} failed: ${reason ?? "unknown error"}`);
    }
    return json.data.result;
  }
}
