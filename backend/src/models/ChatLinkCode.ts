import { randomInt } from "node:crypto";
import { Schema, model, Document } from "mongoose";
import {
  CHAT_CHANNELS,
  ChatChannel,
  DEFAULT_HOUSEHOLD_ID,
  PERSON_OWNERS,
  PersonOwner,
} from "../config/constants";

/**
 * Short one-time codes used during setup:
 * - `connect_group`: carried by the "Add bot to group" link; proves the group
 *   the bot joins was added from our dashboard.
 * - `link_member`: carried by a person's "Link me" link; says which owner the
 *   tapping account belongs to.
 * Codes expire after LINK_CODE_TTL_MINUTES and can be used once.
 */
export const LINK_CODE_PURPOSES = ["connect_group", "link_member"] as const;
export type LinkCodePurpose = (typeof LINK_CODE_PURPOSES)[number];

export const LINK_CODE_TTL_MINUTES = 15;

export interface IChatLinkCode extends Document {
  code: string;
  purpose: LinkCodePurpose;
  householdId: string;
  channel: ChatChannel;
  /** Who the code is for: the person connecting (connect_group) or being linked (link_member). */
  owner: PersonOwner | null;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ChatLinkCodeSchema = new Schema<IChatLinkCode>(
  {
    code: { type: String, required: true, unique: true },
    purpose: { type: String, enum: LINK_CODE_PURPOSES, required: true },
    householdId: { type: String, required: true, default: DEFAULT_HOUSEHOLD_ID },
    channel: { type: String, enum: CHAT_CHANNELS, required: true },
    owner: { type: String, enum: [...PERSON_OWNERS, null], default: null },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// MongoDB deletes expired codes on its own (TTL index).
ChatLinkCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ChatLinkCode = model<IChatLinkCode>("ChatLinkCode", ChatLinkCodeSchema);

// No 0/O/1/I/L, so a code read aloud or typed by hand is unambiguous.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 10;

function generateCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

type NewLinkCode =
  | { purpose: "connect_group"; channel: ChatChannel; owner: PersonOwner; householdId?: string }
  | { purpose: "link_member"; channel: ChatChannel; owner: PersonOwner; householdId?: string };

export async function createLinkCode(input: NewLinkCode): Promise<IChatLinkCode> {
  return ChatLinkCode.create({
    code: generateCode(),
    purpose: input.purpose,
    channel: input.channel,
    householdId: input.householdId ?? DEFAULT_HOUSEHOLD_ID,
    owner: input.owner,
    expiresAt: new Date(Date.now() + LINK_CODE_TTL_MINUTES * 60_000),
  });
}

/**
 * Atomically marks a code used and returns it, or null if it does not exist,
 * has expired, was already used, or is for a different purpose/channel.
 * The TTL index deletes lazily (up to ~60s late), so expiry is checked here too.
 */
export async function consumeLinkCode(
  code: string,
  purpose: LinkCodePurpose,
  channel: ChatChannel,
): Promise<IChatLinkCode | null> {
  const now = new Date();
  return ChatLinkCode.findOneAndUpdate(
    { code: code.trim().toUpperCase(), purpose, channel, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { new: true },
  );
}
