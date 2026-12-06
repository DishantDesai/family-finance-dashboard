import type { MessagingChannel } from "../channels";
import { ChatConnection } from "../models/ChatConnection";
import { decideAccess, type AccessDecision } from "./access";
import { log } from "./log";

type Decision<T extends AccessDecision["type"]> = Extract<AccessDecision, { type: T }>;
export type BotDecision<T extends AccessDecision["type"]> = Decision<T>;

/**
 * The steps owned by later tasks. Each is filled in by its task; until then
 * the default replies so the end-to-end path can be tested.
 */
export interface BotSteps {
  /** FFD-35: connect the group / link a person from a one-time code. */
  setup(channel: MessagingChannel, d: Decision<"setup">): Promise<void>;
  /** FFD-31 + FFD-32: understand the message, save it, confirm in chat. */
  entry(channel: MessagingChannel, d: Decision<"entry">): Promise<void>;
  /** FFD-32 / FFD-33: Undo and account buttons. */
  button(channel: MessagingChannel, d: Decision<"button">): Promise<void>;
  /** FFD-35: an unlinked person in our group; ask who they are. */
  claim(channel: MessagingChannel, d: Decision<"claim">): Promise<void>;
  /** FFD-35: they tapped "I'm <owner>". */
  claimButton(channel: MessagingChannel, d: Decision<"claim_button">): Promise<void>;
}

export const pendingSteps: BotSteps = {
  async setup(channel, d) {
    await channel.send(d.event.chatId, {
      text: "Setup isn't available yet. Please try again once it's finished.",
      replyToMessageId: d.event.messageId,
    });
  },
  async entry(channel, d) {
    await channel.send(d.event.chatId, {
      text: `👋 Got your message, ${d.member.owner}. Saving entries is coming soon.`,
      replyToMessageId: d.event.messageId,
    });
  },
  async button(channel, d) {
    await channel.answerButton(d.event.callbackId, "Not available yet");
  },
  async claim() {},
  async claimButton(channel, d) {
    await channel.answerButton(d.event.callbackId, "Not available yet");
  },
};

export async function routeEvent(
  channel: MessagingChannel,
  event: Parameters<typeof decideAccess>[0],
  steps: BotSteps,
): Promise<void> {
  const decision = await decideAccess(event);
  log("chat_event", { channel: channel.kind, eventId: event.eventId, kind: event.kind, decision: decision.type });

  switch (decision.type) {
    case "setup":
      return steps.setup(channel, decision);
    case "entry":
      return steps.entry(channel, decision);
    case "button":
      return steps.button(channel, decision);
    case "claim":
      return steps.claim(channel, decision);
    case "claim_button":
      return steps.claimButton(channel, decision);
    case "private_hint":
      await channel.send(decision.event.chatId, {
        text: "Hi! Please send your expenses and income in the family group, so everyone can see them.",
      });
      return;
    case "reject_button":
      await channel.answerButton(decision.event.callbackId, "You can't use this button.");
      return;
    case "disconnected":
      await ChatConnection.updateOne(
        { _id: decision.connection._id },
        { $set: { status: "disconnected" } },
      );
      return;
    case "leave":
      log("chat_leave", { channel: channel.kind, chatId: decision.chatId, reason: decision.reason });
      await channel.leaveChat(decision.chatId);
      return;
    case "ignore":
      log("chat_ignore", { channel: channel.kind, reason: decision.reason });
      return;
    default: {
      const unreachable: never = decision;
      throw new Error(`Unhandled decision ${String(unreachable)}`);
    }
  }
}
