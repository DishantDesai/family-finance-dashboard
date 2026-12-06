import type { ChatChannel } from "../config/constants";

/**
 * Channel-neutral message shapes. Every chat app (Telegram, WhatsApp, …) is
 * converted into these by its adapter, so the rest of the bot (parsing,
 * saving, replying) never knows which app a message came from.
 */

export interface ChatSender {
  /** The sender's stable ID inside the chat app (Telegram user id, WhatsApp phone id). */
  externalUserId: string;
  displayName: string;
}

interface InboundBase {
  channel: ChatChannel;
  /** Unique per delivery from the chat app; used to drop retried deliveries. */
  eventId: string;
  chatId: string;
  chatType: "private" | "group";
  sender: ChatSender;
  receivedAt: Date;
}

/** A normal text message. */
export interface InboundText extends InboundBase {
  kind: "text";
  messageId: string;
  text: string;
  /** Group name, when the app sends it (shown in Settings). */
  chatTitle?: string;
}

/** Someone tapped one of our inline buttons (Undo, account picker, …). */
export interface InboundButton extends InboundBase {
  kind: "button";
  /** Must be acknowledged with `answerButton` or the app shows a spinner. */
  callbackId: string;
  /** The message the button was attached to. */
  messageId: string;
  data: string;
}

/** The bot was added to or removed from a chat. */
export interface InboundMembership extends InboundBase {
  kind: "membership";
  change: "added" | "removed";
  chatTitle: string;
}

export type InboundEvent = InboundText | InboundButton | InboundMembership;

export interface ChatButton {
  label: string;
  /** Opaque payload returned in `InboundButton.data`. Keep under 64 bytes (Telegram limit). */
  data: string;
}

export interface OutgoingMessage {
  /** Plain text. Adapters handle any escaping their app needs. */
  text: string;
  /** Rows of buttons shown under the message. */
  buttons?: ChatButton[][];
  /** Reply to (quote) this message in the chat. */
  replyToMessageId?: string;
}

export interface SentMessage {
  messageId: string;
}

/** Raw HTTP request as received by the webhook, for signature checks. */
export interface WebhookRequest {
  headers: Record<string, string | undefined>;
  body: string;
}

export interface MessagingChannel {
  readonly kind: ChatChannel;

  /** True if the request really comes from the chat app (secret header / signature). */
  verifyRequest(req: WebhookRequest): boolean;

  /** Convert one webhook payload into zero or more events. Unknown payloads give []. */
  parseInbound(body: unknown): InboundEvent[];

  send(chatId: string, message: OutgoingMessage): Promise<SentMessage>;
  edit(chatId: string, messageId: string, message: OutgoingMessage): Promise<void>;
  /** Acknowledge a button tap, optionally with a short toast. */
  answerButton(callbackId: string, toast?: string): Promise<void>;
  /** Make the bot leave a chat it should not be in. */
  leaveChat(chatId: string): Promise<void>;
}
