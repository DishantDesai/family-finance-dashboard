import { Schema, model, Document, Types } from "mongoose";
import {
  CHAT_CHANNELS,
  DEFAULT_HOUSEHOLD_ID,
  INCOME_TYPES,
  OWNERS,
  PERSON_OWNERS,
  type ChatChannel,
  type IncomeType,
  type Owner,
  type PersonOwner,
} from "../config/constants";

/**
 * One chat entry in progress or just saved: what the bot has worked out so far,
 * what it is asking, and which saved expense/income it belongs to (for Undo,
 * account and note buttons).
 *
 * Lifecycle: collecting (asking amount/category, then "possible duplicate, add
 * anyway?" if one matches) → saved (optional questions, Edit, Undo) → undone |
 * cancelled. Kept for 7 days so Undo keeps working, then
 * deleted automatically.
 */

export const SESSION_STATUSES = ["collecting", "saved", "undone", "cancelled"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Typed answers the bot is waiting for. Everything else is a button. */
export const AWAITING = ["amount", "note", "date"] as const;
export type Awaiting = (typeof AWAITING)[number];

/** What the sender is changing after saving, via ✏️ Edit (FFD-42). "menu" = picking what to change. */
export const EDIT_FIELDS = ["menu", "amount", "category", "subcategory", "account", "date"] as const;
export type EditField = (typeof EDIT_FIELDS)[number];

export const SESSION_TTL_DAYS = 7;
/** A typed answer is only taken this long after the question. */
export const ANSWER_WINDOW_MINUTES = 15;

export interface IEntryDraft {
  kind: "expense" | "income";
  amount: number | null;
  date: string; // YYYY-MM-DD
  owner: Owner;
  categoryId: Types.ObjectId | null;
  subcategory: string;
  /** True once subcategory was answered or skipped, so it isn't asked again. */
  subcategoryAsked: boolean;
  incomeType: IncomeType | null;
  accountId: Types.ObjectId | null;
  accountAsked: boolean;
  notes: string;
}

/**
 * An existing entry that looks like this one (FFD-53): same amount, date within
 * ±3 days. A snapshot of the closest match, enough to show "Already added: …".
 */
export interface IDuplicateWarning {
  date: string; // YYYY-MM-DD
  owner: Owner;
  categoryId: Types.ObjectId | null;
  subcategory: string;
  incomeType: IncomeType | null;
  notes: string;
  /** How many other entries matched, besides this one. */
  others: number;
}

export interface IChatEntrySession extends Document {
  householdId: string;
  channel: ChatChannel;
  chatId: string;
  /** Who started it: only they can answer or Undo. */
  senderId: string;
  senderOwner: PersonOwner;
  status: SessionStatus;
  awaiting: Awaiting | null;
  awaitingUntil: Date | null;
  editing: EditField | null;
  draft: IEntryDraft;
  /** True once the duplicate check ran, so it runs once per entry (not again after ✏️ Edit). */
  duplicateChecked: boolean;
  /** Set while asking "add anyway?", and kept after No for the cancelled message. */
  duplicate: IDuplicateWarning | null;
  /** The saved Expense or Income, once saved. */
  entryId: Types.ObjectId | null;
  /** The bot message that shows this entry and its buttons. */
  promptMessageId: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DraftSchema = new Schema<IEntryDraft>(
  {
    kind: { type: String, enum: ["expense", "income"], required: true },
    amount: { type: Number, default: null },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    owner: { type: String, enum: OWNERS, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    subcategory: { type: String, default: "" },
    subcategoryAsked: { type: Boolean, default: false },
    incomeType: { type: String, enum: [...INCOME_TYPES, null], default: null },
    accountId: { type: Schema.Types.ObjectId, ref: "PaymentAccount", default: null },
    accountAsked: { type: Boolean, default: false },
    notes: { type: String, default: "" },
  },
  { _id: false },
);

const DuplicateWarningSchema = new Schema<IDuplicateWarning>(
  {
    date: { type: String, required: true },
    owner: { type: String, enum: OWNERS, required: true },
    categoryId: { type: Schema.Types.ObjectId, default: null },
    subcategory: { type: String, default: "" },
    incomeType: { type: String, enum: [...INCOME_TYPES, null], default: null },
    notes: { type: String, default: "" },
    others: { type: Number, default: 0 },
  },
  { _id: false },
);

const ChatEntrySessionSchema = new Schema<IChatEntrySession>(
  {
    householdId: { type: String, default: DEFAULT_HOUSEHOLD_ID },
    channel: { type: String, enum: CHAT_CHANNELS, required: true },
    chatId: { type: String, required: true },
    senderId: { type: String, required: true },
    senderOwner: { type: String, enum: PERSON_OWNERS, required: true },
    status: { type: String, enum: SESSION_STATUSES, default: "collecting" },
    awaiting: { type: String, enum: [...AWAITING, null], default: null },
    awaitingUntil: { type: Date, default: null },
    editing: { type: String, enum: [...EDIT_FIELDS, null], default: null },
    draft: { type: DraftSchema, required: true },
    duplicateChecked: { type: Boolean, default: false },
    duplicate: { type: DuplicateWarningSchema, default: null },
    entryId: { type: Schema.Types.ObjectId, default: null },
    promptMessageId: { type: String, default: null },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true },
);

// "Is this person in the middle of answering something in this chat?"
ChatEntrySessionSchema.index({ channel: 1, chatId: 1, senderId: 1, awaitingUntil: -1 });
ChatEntrySessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ChatEntrySession = model<IChatEntrySession>("ChatEntrySession", ChatEntrySessionSchema);
