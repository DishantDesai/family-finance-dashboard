import { Schema, model, Document } from "mongoose";
import { CHAT_CHANNELS, ChatChannel, DEFAULT_HOUSEHOLD_ID } from "../config/constants";

/**
 * Which chat app a household picked and which group chat the bot listens to.
 * One document per household: switching apps updates it instead of adding one.
 *
 * Status flow: `pending` (app chosen, bot not in a group yet) → `connected`
 * (bot joined the group with a valid code) → `disconnected` (user turned it off
 * or the bot was removed from the group).
 */
export const CHAT_CONNECTION_STATUSES = ["pending", "connected", "disconnected"] as const;
export type ChatConnectionStatus = (typeof CHAT_CONNECTION_STATUSES)[number];

export interface IChatConnection extends Document {
  householdId: string;
  channel: ChatChannel;
  status: ChatConnectionStatus;
  /** The chat app's ID for the family group. Null until connected. */
  chatId: string | null;
  chatTitle: string;
  connectedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ChatConnectionSchema = new Schema<IChatConnection>(
  {
    householdId: { type: String, required: true, default: DEFAULT_HOUSEHOLD_ID },
    channel: { type: String, enum: CHAT_CHANNELS, required: true },
    status: { type: String, enum: CHAT_CONNECTION_STATUSES, required: true, default: "pending" },
    chatId: { type: String, default: null },
    chatTitle: { type: String, default: "" },
    connectedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

ChatConnectionSchema.index({ householdId: 1 }, { unique: true });
// Webhook lookup: "is this incoming chat one of ours?"
ChatConnectionSchema.index(
  { channel: 1, chatId: 1 },
  { unique: true, partialFilterExpression: { chatId: { $type: "string" } } },
);

export const ChatConnection = model<IChatConnection>("ChatConnection", ChatConnectionSchema);
