import { Schema, model, Document } from "mongoose";
import { CHAT_CHANNELS, ChatChannel } from "../config/constants";

/**
 * Chat apps retry webhook deliveries they think failed. Recording each event
 * ID before handling it means a retried "450 groceries" is not saved twice.
 * Records are deleted automatically after a day; retries never come that late.
 */
export interface IProcessedChatEvent extends Document {
  channel: ChatChannel;
  eventId: string;
  createdAt: Date;
}

const ProcessedChatEventSchema = new Schema<IProcessedChatEvent>(
  {
    channel: { type: String, enum: CHAT_CHANNELS, required: true },
    eventId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

ProcessedChatEventSchema.index({ channel: 1, eventId: 1 }, { unique: true });
ProcessedChatEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export const ProcessedChatEvent = model<IProcessedChatEvent>(
  "ProcessedChatEvent",
  ProcessedChatEventSchema,
);

const DUPLICATE_KEY = 11000;

/** Returns true the first time an event is seen, false for a retry. */
export async function claimChatEvent(channel: ChatChannel, eventId: string): Promise<boolean> {
  try {
    await ProcessedChatEvent.create({ channel, eventId });
    return true;
  } catch (err) {
    if ((err as { code?: number }).code === DUPLICATE_KEY) return false;
    throw err;
  }
}
