import { Types } from "mongoose";
import type { ChatButton, MessagingChannel } from "../channels";
import { INCOME_TYPES, PERSON_OWNERS, type IncomeType } from "../config/constants";
import {
  ANSWER_WINDOW_MINUTES,
  ChatEntrySession,
  type IChatEntrySession,
  type IEntryDraft,
} from "../models/ChatEntrySession";
import { Expense } from "../models/Expense";
import { Income } from "../models/Income";
import type { BotDecision } from "./router";
import { getModelCall, loadParseContext } from "./entryContext";
import { log, logError } from "./log";
import type { CategoryOption, ParseContext, ParseResult } from "./parseEntry";
import { readMessage } from "./readMessage";
import { readAmount } from "./ruleParser";

/**
 * The chat conversation for one entry (FFD-32 + FFD-33).
 *
 *   "450 groceries costco"  → saved at once → "which account?" [buttons] → ✅ [Undo] [Add note]
 *   "groceries"             → "how much?" (typed) → saved → …
 *   "expense"               → "how much?" → [category buttons] → saved → [subcategory] → [account] → …
 *
 * Only what the message didn't say is asked. The amount and (for expenses)
 * the category are needed before saving; subcategory and account are asked
 * after saving and can be skipped. Every question edits the same bot message,
 * so the group sees one tidy line per entry.
 *
 * Nothing here logs message text or amounts.
 */

type EntryDecision = BotDecision<"entry">;
type ButtonDecision = BotDecision<"button">;

const TOP_CATEGORIES = 8;
const MAX_WORDS_WITHOUT_AMOUNT = 3;
const START_EXPENSE = /^\/?(?:add\s+)?(?:expense|spent|spend|add)(?:@\w+)?$/i;
const START_INCOME = /^\/?(?:add\s+)?income(?:@\w+)?$/i;

// ── Formatting ──────────────────────────────────────────────────────────────

const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });

function dateLabel(date: string, today: string): string {
  if (date === today) return "Today";
  const yesterday = new Date(`${today}T12:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (date === yesterday.toISOString().slice(0, 10)) return "Yesterday";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
}

function incomeLabel(type: IncomeType): string {
  return type[0].toUpperCase() + type.slice(1);
}

function categoryOf(ctx: ParseContext, id: Types.ObjectId | null): CategoryOption | undefined {
  return id ? ctx.categories.find((c) => c.id === String(id)) : undefined;
}

function accountName(ctx: ParseContext, id: Types.ObjectId | null): string | undefined {
  return id ? ctx.accounts.find((a) => a.id === String(id))?.name : undefined;
}

/** The entry as the group sees it, e.g. "$450.00 · Groceries › Indian grocery". */
function summary(s: IChatEntrySession, ctx: ParseContext): string {
  const d = s.draft;
  const what =
    d.kind === "income"
      ? d.incomeType ? incomeLabel(d.incomeType) : null
      : categoryOf(ctx, d.categoryId)?.name ?? null;
  const first = [d.amount !== null ? money.format(d.amount) : null, what && d.subcategory ? `${what} › ${d.subcategory}` : what]
    .filter(Boolean)
    .join(" · ");
  const second = [dateLabel(d.date, ctx.today), d.owner, accountName(ctx, d.accountId)].filter(Boolean).join(" · ");
  return [first, second, d.notes ? `📝 ${d.notes}` : ""].filter(Boolean).join("\n");
}

function button(s: IChatEntrySession, label: string, action: string, arg?: string | number): ChatButton {
  // e:<session id>:<action>[:<arg>] — at most 55 bytes, under Telegram's 64.
  return { label, data: `e:${String(s._id)}:${action}${arg === undefined ? "" : `:${arg}`}` };
}

function rows<T>(items: T[], perRow: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += perRow) out.push(items.slice(i, i + perRow));
  return out;
}

// ── Questions ───────────────────────────────────────────────────────────────

interface Screen {
  text: string;
  buttons: ChatButton[][];
}

async function categoryOrder(ctx: ParseContext): Promise<CategoryOption[]> {
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const usage = await Expense.aggregate<{ _id: Types.ObjectId; n: number }>([
    { $match: { date: { $gte: since } } },
    { $group: { _id: "$categoryId", n: { $sum: 1 } } },
  ]);
  const count = new Map(usage.map((u) => [String(u._id), u.n]));
  return ctx.categories
    .filter((c) => c.type !== "income")
    .sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0) || a.name.localeCompare(b.name));
}

/** Works out the next question (or the final ✅ screen) for a session. */
async function nextScreen(s: IChatEntrySession, ctx: ParseContext, showAllCategories = false): Promise<Screen> {
  const d = s.draft;
  const head = summary(s, ctx);

  if (s.status === "collecting") {
    const title = d.kind === "income" ? "💰 New income" : "💸 New expense";
    const cancel = [button(s, "✖️ Cancel", "cancel")];
    if (d.amount === null) {
      return { text: `${title}\n${head}\n\nHow much was it? Type the amount, e.g. 45.50`, buttons: [cancel] };
    }
    if (d.kind === "expense") {
      const ordered = await categoryOrder(ctx);
      const shown = showAllCategories ? ordered : ordered.slice(0, TOP_CATEGORIES);
      const buttons = rows(shown.map((c) => button(s, c.name, "cat", c.id)), 3);
      if (!showAllCategories && ordered.length > TOP_CATEGORIES) buttons.push([button(s, "More…", "more")]);
      return { text: `${title}\n${head}\n\nWhich category?`, buttons: [...buttons, cancel] };
    }
    const types = INCOME_TYPES.map((t) => button(s, incomeLabel(t), "inc", t));
    return { text: `${title}\n${head}\n\nWhat kind of income?`, buttons: [...rows(types, 2), cancel] };
  }

  if (s.status === "undone") return { text: `↩️ Undone, removed:\n${head}`, buttons: [] };
  if (s.status === "cancelled") return { text: "✖️ Cancelled. Nothing was saved.", buttons: [] };

  // Saved: optional questions, then the final screen.
  const title = `✅ Saved ${d.kind}`;
  const undo = button(s, "↩️ Undo", "undo");
  const category = categoryOf(ctx, d.categoryId);

  if (s.awaiting === "note") {
    return { text: `${title}\n${head}\n\n📝 Type your note now.`, buttons: [[undo]] };
  }
  if (d.kind === "expense" && !d.subcategoryAsked && !d.subcategory && category?.subcategories.length) {
    const subs = category.subcategories.map((name, i) => button(s, name, "sub", i));
    return {
      text: `${title}\n${head}\n\nWhich ${category.name} subcategory?`,
      buttons: [...rows(subs, 2), [button(s, "Skip", "skip", "sub"), undo]],
    };
  }
  if (!d.accountAsked && !d.accountId) {
    const accounts = accountChoices(ctx, s);
    if (accounts.length) {
      const picks = accounts.map((a) => button(s, a.name, "acc", a.id));
      return {
        text: `${title}\n${head}\n\nWhich account was it ${d.kind === "income" ? "paid into" : "paid from"}?`,
        buttons: [...rows(picks, 2), [button(s, "Skip", "skip", "acc"), undo]],
      };
    }
  }
  return {
    text: `${title}\n${head}`,
    buttons: [[undo, button(s, d.notes ? "📝 Edit note" : "📝 Add note", "note")]],
  };
}

/**
 * The sender's own accounts plus shared ones. An account counts as someone
 * else's when its name has the other person's name ("Jhanvi's Visa Card").
 */
function accountChoices(ctx: ParseContext, s: IChatEntrySession) {
  const others = PERSON_OWNERS.filter((p) => p !== s.senderOwner).map((p) => p.toLowerCase());
  return ctx.accounts.filter((a) => !others.some((p) => new RegExp(`\\b${p}\\b`).test(a.name.toLowerCase())));
}

async function show(channel: MessagingChannel, s: IChatEntrySession, ctx: ParseContext, replyTo?: string, showAll = false) {
  const screen = await nextScreen(s, ctx, showAll);
  if (s.promptMessageId) {
    await channel.edit(s.chatId, s.promptMessageId, screen);
  } else {
    const sent = await channel.send(s.chatId, { ...screen, replyToMessageId: replyTo });
    s.promptMessageId = sent.messageId;
    await s.save();
  }
}

// ── Saving ──────────────────────────────────────────────────────────────────

function entryFields(d: IEntryDraft) {
  return { amount: d.amount, owner: d.owner, date: new Date(d.date), month: d.date.slice(0, 7), accountId: d.accountId };
}

/** Saves once the amount (and category / income type) is known. */
async function saveIfReady(s: IChatEntrySession): Promise<void> {
  const d = s.draft;
  if (s.status !== "collecting" || d.amount === null) return;
  if (d.kind === "expense" && !d.categoryId) return;
  if (d.kind === "income" && !d.incomeType) return;

  const created =
    d.kind === "expense"
      ? await Expense.create({ ...entryFields(d), categoryId: d.categoryId, subcategory: d.subcategory, notes: d.notes })
      : await Income.create({ ...entryFields(d), type: d.incomeType, source: d.notes });
  s.entryId = created._id as Types.ObjectId;
  s.status = "saved";
  s.awaiting = null;
  s.awaitingUntil = null;
  await s.save();
  log("chat_entry_saved", { kind: d.kind, sessionId: String(s._id) });
}

/** Copies a change made after saving onto the saved expense/income. */
async function updateEntry(s: IChatEntrySession, fields: Record<string, unknown>): Promise<void> {
  if (!s.entryId) return;
  const Model = s.draft.kind === "expense" ? Expense : Income;
  await (Model as typeof Expense).updateOne({ _id: s.entryId }, { $set: fields });
}

// ── Starting an entry from a message ────────────────────────────────────────

function draftFrom(result: ParseResult): IEntryDraft | null {
  const base = (r: { date: string; owner: IEntryDraft["owner"]; accountId: string | null; notes: string }) => ({
    date: r.date,
    owner: r.owner,
    accountId: r.accountId ? new Types.ObjectId(r.accountId) : null,
    accountAsked: Boolean(r.accountId),
    notes: r.notes,
    subcategoryAsked: false,
  });
  const expenseCategory = (id: string | null, name: string | null) =>
    // "Other" means no category word matched: ask instead of guessing.
    id && name !== "Other" ? new Types.ObjectId(id) : null;

  switch (result.kind) {
    case "expense":
      return { ...base(result), kind: "expense", amount: result.amount, categoryId: expenseCategory(result.categoryId, result.categoryName), subcategory: result.subcategory, incomeType: null };
    case "income":
      return { ...base(result), kind: "income", amount: result.amount, categoryId: null, subcategory: "", incomeType: result.incomeType };
    case "unclear": {
      const p = result.partial;
      if (!p) return null;
      return p.kind === "expense"
        ? { ...base(p), kind: "expense", amount: null, categoryId: expenseCategory(p.categoryId, p.categoryName), subcategory: p.subcategory, incomeType: null }
        : { ...base(p), kind: "income", amount: null, categoryId: null, subcategory: "", incomeType: p.incomeType };
    }
    case "not_entry":
      return null;
  }
}

function emptyDraft(kind: "expense" | "income", ctx: ParseContext): IEntryDraft {
  return {
    kind,
    amount: null,
    date: ctx.today,
    owner: ctx.sender,
    categoryId: null,
    subcategory: "",
    subcategoryAsked: false,
    incomeType: null,
    accountId: null,
    accountAsked: false,
    notes: "",
  };
}

function awaitText(s: IChatEntrySession, what: "amount" | "note"): void {
  s.awaiting = what;
  s.awaitingUntil = new Date(Date.now() + ANSWER_WINDOW_MINUTES * 60 * 1000);
}

/** Moves the session forward (saving when ready) and shows the next question. */
async function advance(channel: MessagingChannel, s: IChatEntrySession, ctx: ParseContext, replyTo?: string) {
  if (s.status === "collecting" && s.draft.amount === null) awaitText(s, "amount");
  try {
    await saveIfReady(s);
  } catch (err) {
    logError("chat_entry_save_failed", err, { sessionId: String(s._id) });
    s.status = "cancelled";
    await s.save();
    const text = "⚠️ Sorry, I couldn't save that. Please try again in a minute, or add it on the dashboard.";
    if (s.promptMessageId) await channel.edit(s.chatId, s.promptMessageId, { text });
    else await channel.send(s.chatId, { text, replyToMessageId: replyTo });
    return;
  }
  await s.save();
  await show(channel, s, ctx, replyTo);
}

export async function handleEntryText(channel: MessagingChannel, d: EntryDecision): Promise<void> {
  const { event, connection, member } = d;
  const ctx = await loadParseContext(member.owner);

  // 1. Is this the answer to a question we just asked this person?
  const open = await ChatEntrySession.findOne({
    channel: event.channel,
    chatId: event.chatId,
    senderId: event.sender.externalUserId,
    status: { $in: ["collecting", "saved"] },
    awaiting: { $ne: null },
    awaitingUntil: { $gt: new Date() },
  }).sort({ awaitingUntil: -1 });

  let parsed: ParseResult | undefined;
  if (open?.awaiting === "note") {
    open.draft.notes = event.text.trim().slice(0, 200);
    open.awaiting = null;
    open.awaitingUntil = null;
    await updateEntry(open, { notes: open.draft.notes });
    await open.save();
    return show(channel, open, ctx);
  }
  if (open?.awaiting === "amount") {
    const amount = readAmount(event.text);
    if (amount !== null) {
      open.draft.amount = amount;
      open.awaiting = null;
      open.awaitingUntil = null;
      return advance(channel, open, ctx);
    }
    // Not an amount. If it's a new entry, drop the old question; if it's just
    // chat, stay quiet and keep waiting.
    parsed = await readMessage(event.text, ctx, getModelCall());
    if (parsed.kind === "not_entry") return;
    open.status = "cancelled";
    open.awaiting = null;
    await open.save();
    await show(channel, open, ctx);
  }

  // 2. A new entry.
  parsed ??= await readMessage(event.text, ctx, getModelCall());
  // No amount and a longer sentence ("dinner at 7 tonight") is chat, not an
  // entry. Only short ones ("groceries", "uber costco") get "how much?".
  const words = event.text.trim().split(/\s+/).length;
  if (parsed.kind === "unclear" && words > MAX_WORDS_WITHOUT_AMOUNT) return;
  let draft = draftFrom(parsed);
  if (!draft) {
    const text = event.text.trim();
    if (START_EXPENSE.test(text)) draft = emptyDraft("expense", ctx);
    else if (START_INCOME.test(text)) draft = emptyDraft("income", ctx);
  }
  if (!draft) {
    if (parsed.kind === "unclear") {
      await channel.send(event.chatId, { text: `🤔 ${parsed.reason} Try e.g. "450 groceries costco".`, replyToMessageId: event.messageId });
    }
    return; // Normal chat in the family group: stay quiet.
  }

  const session = await ChatEntrySession.create({
    householdId: connection.householdId,
    channel: event.channel,
    chatId: event.chatId,
    senderId: event.sender.externalUserId,
    senderOwner: member.owner,
    draft,
  });
  log("chat_entry_started", { kind: draft.kind, sessionId: String(session._id), result: parsed.kind });
  await advance(channel, session, ctx, event.messageId);
}

// ── Buttons ─────────────────────────────────────────────────────────────────

const BUTTON_RE = /^e:([a-f0-9]{24}):([a-z]+)(?::(.+))?$/;

export async function handleEntryButton(channel: MessagingChannel, d: ButtonDecision): Promise<void> {
  const { event, member } = d;
  const match = BUTTON_RE.exec(event.data);
  const session = match ? await ChatEntrySession.findById(match[1]) : null;
  if (!match || !session || session.chatId !== event.chatId) {
    return channel.answerButton(event.callbackId, "This button has expired.");
  }
  if (session.senderId !== event.sender.externalUserId) {
    return channel.answerButton(event.callbackId, `Only ${session.senderOwner} can change this one.`);
  }

  const [, , action, arg] = match;
  const ctx = await loadParseContext(member.owner);
  const s = session;
  const collecting = s.status === "collecting";
  const saved = s.status === "saved";
  const stale = () => channel.answerButton(event.callbackId, "That step is already done.");

  switch (action) {
    case "cancel": {
      if (!collecting) return stale();
      s.status = "cancelled";
      s.awaiting = null;
      await s.save();
      await show(channel, s, ctx);
      return channel.answerButton(event.callbackId, "Cancelled");
    }
    case "more": {
      if (!collecting) return stale();
      await show(channel, s, ctx, undefined, true);
      return channel.answerButton(event.callbackId);
    }
    case "cat": {
      const category = ctx.categories.find((c) => c.id === arg && c.type !== "income");
      if (!collecting || !category) return stale();
      s.draft.categoryId = new Types.ObjectId(category.id);
      await channel.answerButton(event.callbackId);
      return advance(channel, s, ctx);
    }
    case "inc": {
      if (!collecting || !(INCOME_TYPES as readonly string[]).includes(arg ?? "")) return stale();
      s.draft.incomeType = arg as IncomeType;
      await channel.answerButton(event.callbackId);
      return advance(channel, s, ctx);
    }
    case "sub": {
      const category = categoryOf(ctx, s.draft.categoryId);
      const name = category?.subcategories[Number(arg)];
      if (!saved || !name) return stale();
      s.draft.subcategory = name;
      s.draft.subcategoryAsked = true;
      await updateEntry(s, { subcategory: name });
      break;
    }
    case "acc": {
      const account = ctx.accounts.find((a) => a.id === arg);
      if (!saved || !account) return stale();
      s.draft.accountId = new Types.ObjectId(account.id);
      s.draft.accountAsked = true;
      await updateEntry(s, { accountId: s.draft.accountId });
      break;
    }
    case "skip": {
      if (!saved) return stale();
      if (arg === "sub") s.draft.subcategoryAsked = true;
      else s.draft.accountAsked = true;
      break;
    }
    case "note": {
      if (!saved) return stale();
      awaitText(s, "note");
      break;
    }
    case "undo": {
      if (!saved || !s.entryId) return stale();
      const Model = s.draft.kind === "expense" ? Expense : Income;
      await (Model as typeof Expense).deleteOne({ _id: s.entryId });
      s.status = "undone";
      s.awaiting = null;
      await s.save();
      log("chat_entry_undone", { kind: s.draft.kind, sessionId: String(s._id) });
      await show(channel, s, ctx);
      return channel.answerButton(event.callbackId, "Removed");
    }
    default:
      return channel.answerButton(event.callbackId, "This button has expired.");
  }

  await s.save();
  await show(channel, s, ctx);
  await channel.answerButton(event.callbackId);
}
