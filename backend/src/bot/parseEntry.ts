import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import {
  INCOME_TYPES,
  OWNERS,
  type IncomeType,
  type Owner,
  type PersonOwner,
} from "../config/constants";

/**
 * Turns a casual chat message ("450 groceries costco", "salary 5200",
 * "family 60 uber yesterday") into a validated expense or income draft.
 *
 * Claude Haiku reads the message and must answer through one tool whose
 * schema only allows our real category and account names, so it can't invent
 * one. The answer is then checked again with Zod and mapped to database IDs.
 * Nothing is saved here; FFD-32 saves the draft and replies in chat.
 */

export const PARSER_MODEL = "claude-haiku-5-5";
/** Family's timezone, used to work out "today" / "yesterday". */
export const HOUSEHOLD_TIMEZONE = "America/Toronto";

// ── Inputs and outputs ──────────────────────────────────────────────────────

export interface CategoryOption {
  id: string;
  name: string;
  /** expense | income | both — only expense/both are offered for expenses. */
  type: string;
  subcategories: string[];
}

export interface AccountOption {
  id: string;
  name: string;
  lastFour?: string;
}

export interface ParseContext {
  /** Who sent the message; the default owner. */
  sender: PersonOwner;
  /** YYYY-MM-DD in the household's timezone. */
  today: string;
  categories: CategoryOption[];
  accounts: AccountOption[];
}

interface DraftBase {
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  /** YYYY-MM */
  month: string;
  owner: Owner;
  /** Null when the message didn't say; FFD-33 asks for it afterwards. */
  accountId: string | null;
  accountName: string | null;
  notes: string;
}

export interface ExpenseDraft extends DraftBase {
  kind: "expense";
  categoryId: string;
  categoryName: string;
  subcategory: string;
}

export interface IncomeDraft extends DraftBase {
  kind: "income";
  /** Null when the message only said "income": the bot asks for the type. */
  incomeType: IncomeType | null;
  source: string;
}

export type ParseResult =
  | ExpenseDraft
  | IncomeDraft
  /** Not an entry ("hi", a question, a joke): nothing is saved. */
  | { kind: "not_entry" }
  /**
   * Looked like an entry but something essential was missing or invalid.
   * `partial` holds what was understood (e.g. "groceries" → expense, Groceries),
   * so the bot can ask only for the rest.
   */
  | { kind: "unclear"; reason: string; partial?: PartialDraft };

/** An entry without its amount yet. */
export type PartialDraft =
  | (Omit<ExpenseDraft, "amount" | "categoryId" | "categoryName"> & { categoryId: string | null; categoryName: string | null })
  | Omit<IncomeDraft, "amount">;

/** The model call, injectable so the parser can be tested without the API. */
export type ModelCall = (request: Anthropic.MessageCreateParamsNonStreaming) => Promise<Anthropic.Message>;

// ── Helpers ─────────────────────────────────────────────────────────────────

export function todayIn(timeZone: string, now = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function weekday(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

const TOOL_NAME = "record_entry";
const OWNER_CHOICES = ["sender", ...OWNERS] as const;

function buildTool(ctx: ParseContext) {
  const expenseCategories = ctx.categories.filter((c) => c.type !== "income").map((c) => c.name);
  const accountNames = ctx.accounts.map((a) => a.name);
  return {
    name: TOOL_NAME,
    description:
      "Record what the family chat message means. Call this exactly once for every message, including messages that are not an expense or income (kind = not_entry).",
    strict: true,
    input_schema: {
      type: "object" as const,
      additionalProperties: false,
      required: ["kind", "amount", "category", "subcategory", "income_type", "date", "owner", "account", "note"],
      properties: {
        kind: {
          type: "string",
          enum: ["expense", "income", "not_entry"],
          description: "expense = money spent; income = money received (salary, bonus, dividend, refund…); not_entry = anything else.",
        },
        amount: {
          type: ["number", "null"],
          description: "Positive amount in dollars, e.g. 45.2. Expand shorthand like 1.2k = 1200. Null if not_entry or no amount given.",
        },
        category: {
          type: ["string", "null"],
          enum: [...expenseCategories, null],
          description: "For expenses: the best matching category. Use \"Other\" only if nothing fits. Null for income / not_entry.",
        },
        subcategory: {
          type: ["string", "null"],
          description: "For expenses: one of the chosen category's subcategories if one clearly matches, else null.",
        },
        income_type: {
          type: ["string", "null"],
          enum: [...INCOME_TYPES, null],
          description: "For income only: salary, bonus, dividend, or other. Null otherwise.",
        },
        date: {
          type: "string",
          description: "YYYY-MM-DD. Today unless the message says otherwise (yesterday, last friday, nov 3…). Never in the future.",
        },
        owner: {
          type: "string",
          enum: [...OWNER_CHOICES],
          description: "\"sender\" by default. \"Family\" if the message says it's for the family/shared/household. A person's name only if the message names them as the one who spent/earned.",
        },
        account: {
          type: ["string", "null"],
          enum: [...accountNames, null],
          description: "Payment account only if the message mentions it (card name, bank, last four digits, cash). Otherwise null.",
        },
        note: {
          type: "string",
          description: "Short description from the message (merchant or what it was), e.g. \"Costco\". Empty string if none.",
        },
      },
    },
  };
}

function buildSystemPrompt(ctx: ParseContext): string {
  const categoryLines = ctx.categories
    .filter((c) => c.type !== "income")
    .map((c) => `- ${c.name}${c.subcategories.length ? ` (subcategories: ${c.subcategories.join(", ")})` : ""}`)
    .join("\n");
  const accountLines = ctx.accounts.length
    ? ctx.accounts.map((a) => `- ${a.name}${a.lastFour ? ` (ends ${a.lastFour})` : ""}`).join("\n")
    : "- (none)";

  return [
    "You read short messages from a family finance Telegram group and record what they mean with the record_entry tool.",
    "Messages are informal: \"450 groceries costco\", \"salary 5200\", \"60 uber yesterday\", \"family 120 dinner\".",
    "A message with an amount and something bought or paid is an expense. Salary, bonus, dividends, refunds, money received are income.",
    "Greetings, questions, and chat without an amount are not_entry.",
    "",
    `Today is ${weekday(ctx.today)} ${ctx.today}. The sender is ${ctx.sender}.`,
    "",
    "Expense categories:",
    categoryLines,
    "",
    "Payment accounts:",
    accountLines,
  ].join("\n");
}

const ToolInput = z.object({
  kind: z.enum(["expense", "income", "not_entry"]),
  amount: z.number().nullable(),
  category: z.string().nullable(),
  subcategory: z.string().nullable(),
  income_type: z.enum(INCOME_TYPES).nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  owner: z.enum(OWNER_CHOICES),
  account: z.string().nullable(),
  note: z.string(),
});

const MAX_AMOUNT = 1_000_000;

// ── Main ────────────────────────────────────────────────────────────────────

export async function parseEntry(text: string, ctx: ParseContext, callModel: ModelCall): Promise<ParseResult> {
  const message = text.trim().slice(0, 500);
  if (!message) return { kind: "not_entry" };

  const tool = buildTool(ctx);
  const response = await callModel({
    model: PARSER_MODEL,
    max_tokens: 512,
    // Forced tool use needs thinking off; this is a short extraction task.
    thinking: { type: "disabled" },
    system: buildSystemPrompt(ctx),
    // `strict` isn't in this SDK version's types but is sent as-is.
    tools: [tool as Anthropic.Tool],
    tool_choice: { type: "tool", name: TOOL_NAME },
    messages: [{ role: "user", content: message }],
  });

  const call = response.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === TOOL_NAME,
  );
  if (!call) return { kind: "unclear", reason: "I couldn't read that message." };

  const parsed = ToolInput.safeParse(call.input);
  if (!parsed.success) return { kind: "unclear", reason: "I couldn't read that message." };
  const input = parsed.data;

  if (input.kind === "not_entry") return { kind: "not_entry" };

  if (input.amount === null || !(input.amount > 0) || input.amount > MAX_AMOUNT) {
    return { kind: "unclear", reason: "I couldn't find the amount." };
  }
  const amount = Math.round(input.amount * 100) / 100;

  // Never in the future: the household's "today" wins over the model.
  const date = input.date > ctx.today ? ctx.today : input.date;
  const owner: Owner = input.owner === "sender" ? ctx.sender : input.owner;

  const account = input.account ? ctx.accounts.find((a) => a.name === input.account) : undefined;
  const base: DraftBase = {
    amount,
    date,
    month: date.slice(0, 7),
    owner,
    accountId: account?.id ?? null,
    accountName: account?.name ?? null,
    notes: input.note.trim().slice(0, 200),
  };

  if (input.kind === "income") {
    return { ...base, kind: "income", incomeType: input.income_type ?? "other", source: base.notes };
  }

  const category =
    ctx.categories.find((c) => c.type !== "income" && c.name === input.category) ??
    ctx.categories.find((c) => c.name === "Other");
  if (!category) return { kind: "unclear", reason: "I couldn't tell which category that is." };

  const subcategory =
    input.subcategory && category.subcategories.includes(input.subcategory) ? input.subcategory : "";

  return { ...base, kind: "expense", categoryId: category.id, categoryName: category.name, subcategory };
}
