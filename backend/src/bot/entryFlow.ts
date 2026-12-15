import { Types } from "mongoose";
import type { ChatButton, MessagingChannel } from "../channels";
import { INCOME_TYPES, PERSON_OWNERS, type IncomeType } from "../config/constants";
import {
  ANSWER_WINDOW_MINUTES,
  ChatEntrySession,
  EDIT_FIELDS,
  type Awaiting,
  type EditField,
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
import { readAmount, readDate } from "./ruleParser";
import { findDuplicates } from "../utils/duplicates";

/**
 * The chat conversation for one entry (FFD-32 + FFD-33).
 *
 *   "450 groceries costco"  → saved at once → "which account?" [buttons] → ✅ [Undo] [Add note]
 *   "groceries"             → "how much?" (typed) → saved → …
 *   "expense"               → "how much?" → [category buttons] → saved → [subcategory] → [account] → …
 *   ✏️ Edit on a saved entry → [Amount] [Category] [Subcategory] [Account] [Date] → the
 *                              saved expense/income is updated in place (FFD-42)
 *
 * Before saving, if an entry with the same amount within ±3 days exists
 * (anyone's, same kind), the bot asks "add this one anyway?" [Yes] [No] (FFD-53).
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
  if (date === daysBefore(today, 1)) return "Yesterday";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
}

function daysBefore(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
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

/** "Already added: $45.50 · Groceries › Costco · Dec 9 · by Jhanvi (and 2 more)", then "📝 note" if it has one. */
function duplicateLine(s: IChatEntrySession, ctx: ParseContext): string {
  const dup = s.duplicate;
  if (!dup || s.draft.amount === null) return "";
  const category = dup.incomeType ? incomeLabel(dup.incomeType) : categoryOf(ctx, dup.categoryId)?.name;
  const what = category && dup.subcategory ? `${category} › ${dup.subcategory}` : category;
  const line = [money.format(s.draft.amount), what, dateLabel(dup.date, ctx.today), `by ${dup.owner}`].filter(Boolean).join(" · ");
  const more = dup.others ? ` (and ${dup.others} more)` : "";
  const note = dup.notes ? `\n📝 ${dup.notes.slice(0, 200)}` : "";
  return `Already added: ${line}${more}${note}`;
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
    if (s.duplicate) {
      return {
        text: `⚠️ Possible duplicate\n${title}\n${head}\n\n${duplicateLine(s, ctx)}\nAdd this one anyway?`,
        buttons: [[button(s, "✅ Yes, add it", "dup", "yes"), button(s, "✖️ No", "dup", "no")]],
      };
    }
    const cancel = [button(s, "✖️ Cancel", "cancel")];
    if (d.amount === null) {
      return { text: `${title}\n${head}\n\nHow much was it? Type the amount, e.g. 45.50`, buttons: [cancel] };
    }
    if (d.kind === "expense") {
      return { text: `${title}\n${head}\n\nWhich category?`, buttons: [...(await categoryButtons(s, ctx, showAllCategories)), cancel] };
    }
    return { text: `${title}\n${head}\n\nWhat kind of income?`, buttons: [...incomeTypeButtons(s), cancel] };
  }

  if (s.status === "undone") return { text: `↩️ Undone, removed:\n${head}`, buttons: [] };
  if (s.status === "cancelled") {
    if (s.duplicate) return { text: `✖️ Not added, it was already there.\n${duplicateLine(s, ctx)}`, buttons: [] };
    return { text: "✖️ Cancelled. Nothing was saved.", buttons: [] };
  }

  // Saved: optional questions, then the final screen.
  const title = `✅ Saved ${d.kind}`;
  const undo = button(s, "↩️ Undo", "undo");
  const category = categoryOf(ctx, d.categoryId);

  if (s.awaiting === "note") {
    return { text: `${title}\n${head}\n\n📝 Type your note now.`, buttons: [[undo]] };
  }
  if (s.editing) {
    const question = await editQuestion(s, ctx, showAllCategories);
    return { text: `${title}\n${head}\n\n${question.text}`, buttons: question.buttons };
  }
  const edit = button(s, "✏️ Edit", "edit");
  if (d.kind === "expense" && !d.subcategoryAsked && !d.subcategory && category?.subcategories.length) {
    const subs = category.subcategories.map((name, i) => button(s, name, "sub", i));
    return {
      text: `${title}\n${head}\n\nWhich ${category.name} subcategory?`,
      buttons: [...rows(subs, 2), [button(s, "Skip", "skip", "sub"), edit, undo]],
    };
  }
  if (!d.accountAsked && !d.accountId) {
    const accounts = accountChoices(ctx, s);
    if (accounts.length) {
      const picks = accounts.map((a) => button(s, a.name, "acc", a.id));
      return {
        text: `${title}\n${head}\n\nWhich account was it ${d.kind === "income" ? "paid into" : "paid from"}?`,
        buttons: [...rows(picks, 2), [button(s, "Skip", "skip", "acc"), edit, undo]],
      };
    }
  }
  return {
    text: `${title}\n${head}`,
    buttons: [[undo, edit], [button(s, d.notes ? "📝 Edit note" : "📝 Add note", "note")]],
  };
}

async function categoryButtons(s: IChatEntrySession, ctx: ParseContext, showAll: boolean): Promise<ChatButton[][]> {
  const ordered = await categoryOrder(ctx);
  const shown = showAll ? ordered : ordered.slice(0, TOP_CATEGORIES);
  const buttons = rows(shown.map((c) => button(s, c.name, "cat", c.id)), 3);
  if (!showAll && ordered.length > TOP_CATEGORIES) buttons.push([button(s, "More…", "more")]);
  return buttons;
}

function incomeTypeButtons(s: IChatEntrySession): ChatButton[][] {
  return rows(INCOME_TYPES.map((t) => button(s, incomeLabel(t), "inc", t)), 2);
}

// ── Editing a saved entry (FFD-42) ──────────────────────────────────────────

const DATE_CHOICES = 4; // Today, Yesterday and the two days before

/** Fields that can be changed for this entry, as [field, label]. */
function editChoices(s: IChatEntrySession, ctx: ParseContext): [EditField, string][] {
  const d = s.draft;
  const hasSubs = d.kind === "expense" && Boolean(categoryOf(ctx, d.categoryId)?.subcategories.length);
  const choices: [EditField, string][] = [
    ["amount", "Amount"],
    ["category", d.kind === "income" ? "Type" : "Category"],
    ["subcategory", "Subcategory"],
    ["account", "Account"],
    ["date", "Date"],
  ];
  return choices.filter(([field]) => field !== "subcategory" || hasSubs);
}

async function editQuestion(s: IChatEntrySession, ctx: ParseContext, showAll: boolean): Promise<Screen> {
  const d = s.draft;
  const back = button(s, "⬅️ Back", "back");
  switch (s.editing) {
    case "amount":
      return { text: "✏️ Type the new amount, e.g. 45.50", buttons: [[back]] };
    case "date": {
      const days = Array.from({ length: DATE_CHOICES }, (_, i) => daysBefore(ctx.today, i));
      const picks = days.map((day) => button(s, dateLabel(day, ctx.today), "date", day));
      return { text: '✏️ Which date? Tap one, or type it, e.g. "Nov 3".', buttons: [...rows(picks, 2), [back]] };
    }
    case "category":
      return d.kind === "income"
        ? { text: "✏️ What kind of income?", buttons: [...incomeTypeButtons(s), [back]] }
        : { text: "✏️ Which category?", buttons: [...(await categoryButtons(s, ctx, showAll)), [back]] };
    case "subcategory": {
      const subs = (categoryOf(ctx, d.categoryId)?.subcategories ?? []).map((name, i) => button(s, name, "sub", i));
      return { text: "✏️ Which subcategory?", buttons: [...rows(subs, 2), [button(s, "None", "sub", "none"), back]] };
    }
    case "account": {
      const picks = accountChoices(ctx, s).map((a) => button(s, a.name, "acc", a.id));
      return { text: "✏️ Which account?", buttons: [...rows(picks, 2), [button(s, "None", "acc", "none"), back]] };
    }
    default: {
      const picks = editChoices(s, ctx).map(([field, label]) => button(s, label, "ef", field));
      return { text: "✏️ What do you want to change?", buttons: [...rows(picks, 2), [back]] };
    }
  }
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

/**
 * Looks for an existing entry like this one, once per entry. A match is kept on
 * the session, and the save waits for "add anyway?".
 */
async function checkDuplicate(s: IChatEntrySession): Promise<void> {
  const d = s.draft;
  if (s.duplicateChecked || d.amount === null) return;
  s.duplicateChecked = true;
  const [closest, ...rest] = await findDuplicates({ date: new Date(d.date), amount: d.amount, kinds: [d.kind] });
  if (!closest) return;
  s.duplicate = {
    date: closest.date.toISOString().slice(0, 10),
    owner: closest.owner,
    categoryId: closest.categoryId,
    subcategory: closest.subcategory,
    incomeType: closest.incomeType,
    notes: closest.notes,
    others: rest.length,
  };
  log("chat_entry_duplicate_warned", { kind: d.kind, sessionId: String(s._id), matches: rest.length + 1 });
}

/** Saves once the amount (and category / income type) is known, and no duplicate warning is waiting. */
async function saveIfReady(s: IChatEntrySession): Promise<void> {
  const d = s.draft;
  if (s.status !== "collecting" || d.amount === null) return;
  if (d.kind === "expense" && !d.categoryId) return;
  if (d.kind === "income" && !d.incomeType) return;
  await checkDuplicate(s);
  if (s.duplicate) return;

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

function awaitText(s: IChatEntrySession, what: Awaiting): void {
  s.awaiting = what;
  s.awaitingUntil = new Date(Date.now() + ANSWER_WINDOW_MINUTES * 60 * 1000);
}

function stopEditing(s: IChatEntrySession): void {
  s.editing = null;
  s.awaiting = null;
  s.awaitingUntil = null;
}

async function setDate(s: IChatEntrySession, date: string): Promise<void> {
  s.draft.date = date;
  await updateEntry(s, { date: new Date(date), month: date.slice(0, 7) });
}

/**
 * Applies a typed amount or date. Returns false if the text isn't one. For a
 * saved entry this is an edit: the saved expense/income is updated too.
 */
async function answerTyped(s: IChatEntrySession, what: Extract<Awaiting, "amount" | "date">, text: string, ctx: ParseContext): Promise<boolean> {
  if (what === "amount") {
    const amount = readAmount(text);
    if (amount === null) return false;
    s.draft.amount = amount;
    await updateEntry(s, { amount });
  } else {
    const date = readDate(text, ctx.today);
    if (date === null) return false;
    await setDate(s, date);
  }
  stopEditing(s);
  if (s.status === "saved") {
    await s.save();
    log("chat_entry_edited", { kind: s.draft.kind, field: what, sessionId: String(s._id) });
  }
  return true;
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
  if (open?.awaiting === "amount" || open?.awaiting === "date") {
    if (await answerTyped(open, open.awaiting, event.text, ctx)) {
      return open.status === "collecting" ? advance(channel, open, ctx) : show(channel, open, ctx);
    }
    // Not an answer. If it's a new entry, drop the old question; if it's just
    // chat, stay quiet and keep waiting.
    parsed = await readMessage(event.text, ctx, getModelCall());
    if (parsed.kind === "not_entry") return;
    // An unsaved entry is cancelled; a saved one just stops editing.
    if (open.status === "collecting") open.status = "cancelled";
    stopEditing(open);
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

  const editing = saved ? s.editing : null;
  // Toast after a change made through ✏️ Edit.
  let toast: string | undefined;
  const edited = (field: EditField) => {
    log("chat_entry_edited", { kind: s.draft.kind, field, sessionId: String(s._id) });
    stopEditing(s);
    toast = "Updated";
  };

  switch (action) {
    case "cancel": {
      if (!collecting) return stale();
      s.status = "cancelled";
      s.awaiting = null;
      await s.save();
      await show(channel, s, ctx);
      return channel.answerButton(event.callbackId, "Cancelled");
    }
    case "dup": {
      if (!collecting || !s.duplicate || (arg !== "yes" && arg !== "no")) return stale();
      if (arg === "yes") {
        s.duplicate = null; // duplicateChecked stays true, so the save goes ahead.
        log("chat_entry_duplicate_kept", { kind: s.draft.kind, sessionId: String(s._id) });
        await channel.answerButton(event.callbackId);
        return advance(channel, s, ctx);
      }
      s.status = "cancelled";
      s.awaiting = null;
      await s.save();
      log("chat_entry_duplicate_dropped", { kind: s.draft.kind, sessionId: String(s._id) });
      await show(channel, s, ctx);
      return channel.answerButton(event.callbackId, "Not added");
    }
    case "more": {
      if (!collecting && editing !== "category") return stale();
      await show(channel, s, ctx, undefined, true);
      return channel.answerButton(event.callbackId);
    }
    case "cat": {
      const category = ctx.categories.find((c) => c.id === arg && c.type !== "income");
      if (!category || s.draft.kind !== "expense") return stale();
      if (collecting) {
        s.draft.categoryId = new Types.ObjectId(category.id);
        await channel.answerButton(event.callbackId);
        return advance(channel, s, ctx);
      }
      if (editing !== "category") return stale();
      if (String(s.draft.categoryId) !== category.id) {
        // A new category: its subcategory is asked again (if it has any).
        s.draft.categoryId = new Types.ObjectId(category.id);
        s.draft.subcategory = "";
        await updateEntry(s, { categoryId: s.draft.categoryId, subcategory: "" });
      }
      edited("category");
      if (category.subcategories.length && !s.draft.subcategory) s.editing = "subcategory";
      break;
    }
    case "inc": {
      if (!(INCOME_TYPES as readonly string[]).includes(arg ?? "") || s.draft.kind !== "income") return stale();
      s.draft.incomeType = arg as IncomeType;
      if (collecting) {
        await channel.answerButton(event.callbackId);
        return advance(channel, s, ctx);
      }
      if (editing !== "category") return stale();
      await updateEntry(s, { type: s.draft.incomeType });
      edited("category");
      break;
    }
    case "sub": {
      const category = categoryOf(ctx, s.draft.categoryId);
      const name = arg === "none" ? "" : category?.subcategories[Number(arg)];
      if (!saved || name === undefined) return stale();
      s.draft.subcategory = name;
      s.draft.subcategoryAsked = true;
      await updateEntry(s, { subcategory: name });
      if (editing) edited("subcategory");
      break;
    }
    case "acc": {
      const account = arg === "none" ? null : ctx.accounts.find((a) => a.id === arg);
      if (!saved || account === undefined) return stale();
      s.draft.accountId = account ? new Types.ObjectId(account.id) : null;
      s.draft.accountAsked = true;
      await updateEntry(s, { accountId: s.draft.accountId });
      if (editing) edited("account");
      break;
    }
    case "date": {
      if (editing !== "date" || !arg || !/^\d{4}-\d{2}-\d{2}$/.test(arg) || arg > ctx.today) return stale();
      await setDate(s, arg);
      edited("date");
      break;
    }
    case "skip": {
      if (!saved) return stale();
      if (arg === "sub") s.draft.subcategoryAsked = true;
      else s.draft.accountAsked = true;
      break;
    }
    case "edit": {
      if (!saved) return stale();
      stopEditing(s);
      s.editing = "menu";
      break;
    }
    case "ef": {
      const field = EDIT_FIELDS.find((f) => f === arg && f !== "menu");
      if (!saved || !editing || !field) return stale();
      stopEditing(s);
      s.editing = field;
      if (field === "amount" || field === "date") awaitText(s, field);
      break;
    }
    case "back": {
      if (!saved) return stale();
      const toMenu = editing !== null && editing !== "menu";
      stopEditing(s);
      if (toMenu) s.editing = "menu";
      break;
    }
    case "note": {
      if (!saved) return stale();
      stopEditing(s);
      awaitText(s, "note");
      break;
    }
    case "undo": {
      if (!saved || !s.entryId) return stale();
      const Model = s.draft.kind === "expense" ? Expense : Income;
      await (Model as typeof Expense).deleteOne({ _id: s.entryId });
      s.status = "undone";
      stopEditing(s);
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
  await channel.answerButton(event.callbackId, toast);
}
