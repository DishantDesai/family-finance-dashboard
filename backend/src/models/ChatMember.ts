import { Schema, model, Document } from "mongoose";
import {
  CHAT_CHANNELS,
  ChatChannel,
  DEFAULT_HOUSEHOLD_ID,
  PERSON_OWNERS,
  PersonOwner,
} from "../config/constants";

/**
 * "This chat-app account belongs to Jhanvi." Lets the bot fill in the owner of
 * an entry from whoever sent the message, and ignore anyone not linked.
 * Each person has at most one linked account per chat app, and an account can
 * belong to only one person.
 */
export interface IChatMember extends Document {
  householdId: string;
  channel: ChatChannel;
  /** The sender's ID inside the chat app (e.g. Telegram user id). */
  externalUserId: string;
  owner: PersonOwner;
  /** Name shown in the chat app at link time, for the Settings screen. */
  displayName: string;
  linkedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ChatMemberSchema = new Schema<IChatMember>(
  {
    householdId: { type: String, required: true, default: DEFAULT_HOUSEHOLD_ID },
    channel: { type: String, enum: CHAT_CHANNELS, required: true },
    externalUserId: { type: String, required: true },
    owner: { type: String, enum: PERSON_OWNERS, required: true },
    displayName: { type: String, default: "" },
    linkedAt: { type: Date, required: true, default: () => new Date() },
  },
  { timestamps: true },
);

// Webhook lookup: "who sent this?"
ChatMemberSchema.index({ channel: 1, externalUserId: 1 }, { unique: true });
ChatMemberSchema.index({ householdId: 1, channel: 1, owner: 1 }, { unique: true });

export const ChatMember = model<IChatMember>("ChatMember", ChatMemberSchema);
