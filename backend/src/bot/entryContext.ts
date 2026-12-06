import Anthropic from "@anthropic-ai/sdk";
import type { PersonOwner } from "../config/constants";
import { Category } from "../models/Category";
import { PaymentAccount } from "../models/PaymentAccount";
import { HOUSEHOLD_TIMEZONE, todayIn, type ModelCall, type ParseContext } from "./parseEntry";

/** Loads the real categories and accounts the parser may choose from. */
export async function loadParseContext(sender: PersonOwner, now = new Date()): Promise<ParseContext> {
  const [categories, accounts] = await Promise.all([
    Category.find({}, { name: 1, type: 1, subcategories: 1 }).sort({ name: 1 }).lean(),
    PaymentAccount.find({ isActive: true }, { name: 1, lastFour: 1 }).sort({ name: 1 }).lean(),
  ]);
  return {
    sender,
    today: todayIn(HOUSEHOLD_TIMEZONE, now),
    categories: categories.map((c) => ({
      id: String(c._id),
      name: c.name,
      type: c.type,
      subcategories: (c.subcategories ?? []).map((s) => s.name),
    })),
    accounts: accounts.map((a) => ({ id: String(a._id), name: a.name, lastFour: a.lastFour })),
  };
}

let client: Anthropic | undefined;

/**
 * The Claude fallback, or undefined when no real key is set (the default:
 * the bot then runs on free rules only). Placeholder keys like "sk-ant-..."
 * count as not set.
 */
export function getModelCall(): ModelCall | undefined {
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  return key.startsWith("sk-ant-") && key.length > 30 ? callClaude : undefined;
}

/** Real Claude call, reusing one client per Lambda container. */
export const callClaude: ModelCall = (request) => {
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 15_000, maxRetries: 1 });
  return client.messages.create(request);
};
