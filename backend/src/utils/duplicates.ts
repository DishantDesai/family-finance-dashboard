import { Types } from "mongoose";
import type { IncomeType, Owner } from "../config/constants";
import { Expense } from "../models/Expense";
import { Income } from "../models/Income";

/**
 * Finding entries that might already be the one about to be added. Imports (staging a statement)
 * and the chat bot (FFD-53, before saving) both use the same rule:
 *
 *   same amount (to the cent) + date within ±3 days [+ same account, when it's known]
 *
 * ±3 days covers a bank posting date that lags the purchase, and the overlapping statement cycles
 * that are the main source of duplicates in imports (a card whose cycle runs the 21st to the 21st).
 * Scoping to the account, when the caller knows it, stops a coincidental same-amount charge on a
 * *different* card from being flagged.
 */

export const DUPLICATE_WINDOW_DAYS = 3;

export type EntryKind = "expense" | "income";

export interface DuplicateMatch {
  kind: EntryKind;
  id: Types.ObjectId;
  date: Date;
  owner: Owner;
  /** Expenses only. */
  categoryId: Types.ObjectId | null;
  /** Expenses only; "" when none. */
  subcategory: string;
  /** Income only. */
  incomeType: IncomeType | null;
  /**
   * The note. When `notes` is empty: an imported expense's bank `description`, or an income's
   * `source` (where the bot stores an income note).
   */
  notes: string;
}

interface DuplicateQuery {
  date: Date;
  amount: number;
  accountId?: Types.ObjectId | null;
  /** Which collections to look in. */
  kinds: readonly EntryKind[];
}

/** Every match, closest date first. */
export async function findDuplicates({ date, amount, accountId, kinds }: DuplicateQuery): Promise<DuplicateMatch[]> {
  const dayMs = 24 * 60 * 60 * 1000;
  const filter: Record<string, unknown> = {
    date: {
      $gte: new Date(date.getTime() - DUPLICATE_WINDOW_DAYS * dayMs),
      $lte: new Date(date.getTime() + DUPLICATE_WINDOW_DAYS * dayMs),
    },
    amount: Math.round(amount * 100) / 100,
  };
  if (accountId) filter.accountId = accountId;

  const [expenses, incomes] = await Promise.all([
    kinds.includes("expense") ? Expense.find(filter).select("_id date owner categoryId subcategory notes description").lean() : [],
    kinds.includes("income") ? Income.find(filter).select("_id date owner type notes source").lean() : [],
  ]);

  const matches: DuplicateMatch[] = [
    ...expenses.map((e) => ({ kind: "expense" as const, id: e._id, date: e.date, owner: e.owner, categoryId: e.categoryId ?? null, subcategory: e.subcategory ?? "", incomeType: null, notes: e.notes || e.description || "" })),
    ...incomes.map((i) => ({ kind: "income" as const, id: i._id, date: i.date, owner: i.owner, categoryId: null, subcategory: "", incomeType: i.type, notes: i.notes || i.source || "" })),
  ];
  const distance = (m: DuplicateMatch) => Math.abs(m.date.getTime() - date.getTime());
  return matches.sort((a, b) => distance(a) - distance(b));
}
