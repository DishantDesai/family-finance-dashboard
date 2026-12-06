import { PERSON_OWNERS, type IncomeType, type Owner, type PersonOwner } from "../config/constants";
import { ACCOUNT_ALIASES, CATEGORY_KEYWORDS, FAMILY_WORDS, INCOME_KEYWORDS } from "./keywords";
import type { AccountOption, CategoryOption, ParseContext, ParseResult } from "./parseEntry";

/**
 * Free, rule-based reader for chat messages: no AI, no API key.
 *
 * It finds the amount ("450", "$4.75", "1.5k"), the date ("yesterday",
 * "last friday", "nov 3"), who it's for ("family", "jhanvi"), the account
 * ("visa", "cash", "ending 4521") and the category from words in
 * keywords.ts and the real category/subcategory names.
 *
 * `confident` is false when it had to guess (no category word, so "Other",
 * or several possible amounts). readMessage.ts may then ask Claude, if a key
 * is configured.
 */

export interface RuleParse {
  result: ParseResult;
  confident: boolean;
}

const MAX_AMOUNT = 1_000_000;

// ── Text helpers ────────────────────────────────────────────────────────────

/** Text with consumed parts blanked out, so later steps don't reuse them. */
class Scratch {
  constructor(public text: string) {}
  mask(start: number, end: number): void {
    this.text = this.text.slice(0, start) + " ".repeat(end - start) + this.text.slice(end);
  }
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Regex for a word or phrase, allowing a plural ("grocery" ↔ "groceries"). */
function phraseRe(phrase: string, flags = "i"): RegExp {
  const p = phrase.toLowerCase();
  let body: string;
  if (/ies$/.test(p) && p.length > 4) body = `${escapeRe(p.slice(0, -3))}(?:y|ies)`;
  else if (/y$/.test(p) && p.length > 3 && !/[aeiou]y$/.test(p)) body = `${escapeRe(p.slice(0, -1))}(?:y|ies)`;
  else if (/[^s]s$/.test(p) && p.length > 4) body = `${escapeRe(p.slice(0, -1))}s?`;
  else body = `${escapeRe(p)}(?:s|es)?`;
  return new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`, flags);
}

function findPhrase(text: string, phrase: string): { start: number; end: number } | null {
  const m = phraseRe(phrase).exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

// ── Dates ───────────────────────────────────────────────────────────────────

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isRealDate(y: number, m: number, d: number): boolean {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const WEEKDAYS: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
};

/** Finds a date in the message and blanks it out. Returns null for "today". */
function takeDate(s: Scratch, today: string): string | null {
  const [ty, tm] = today.split("-").map(Number);
  const rules: { re: RegExp; date: (m: RegExpExecArray) => string | null }[] = [
    { re: /\b(\d{4})-(\d{2})-(\d{2})\b/, date: (m) => (isRealDate(+m[1], +m[2], +m[3]) ? iso(+m[1], +m[2], +m[3]) : null) },
    { re: /\bday before yesterday\b/, date: () => addDays(today, -2) },
    { re: /\b(?:yesterday|yday|ystd)\b/, date: () => addDays(today, -1) },
    { re: /\b(?:today|tonight|this morning)\b/, date: () => today },
    { re: /\b(\d{1,2}) days? ago\b/, date: (m) => addDays(today, -Number(m[1])) },
    {
      // "last friday", "on fri", "friday" (short forms need last/on/this, so "sat" alone isn't a date)
      re: /\b(?:(last|on|this)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)\b/,
      date: (m) => {
        if (!m[1] && m[2].length <= 5 && !m[2].endsWith("day")) return null;
        const want = WEEKDAYS[m[2]];
        const now = new Date(`${today}T12:00:00Z`).getUTCDay();
        let back = (now - want + 7) % 7;
        if (back === 0 && m[1] === "last") back = 7;
        return addDays(today, -back);
      },
    },
    {
      re: new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`),
      date: (m) => monthDay(m[1], Number(m[2])),
    },
    {
      re: new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}(?![a-z])`),
      date: (m) => monthDay(m[2], Number(m[1])),
    },
    {
      // "on the 5th": this month, or last month if the 5th hasn't come yet.
      re: /\bon\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/,
      date: (m) => {
        const d = Number(m[1]);
        let [y, mo] = [ty, tm];
        if (iso(y, mo, d) > today) [y, mo] = mo === 1 ? [y - 1, 12] : [y, mo - 1];
        return isRealDate(y, mo, d) ? iso(y, mo, d) : null;
      },
    },
  ];

  function monthDay(monthWord: string, day: number): string | null {
    const mo = MONTHS.indexOf(monthWord.slice(0, 3)) + 1;
    let y = ty;
    if (iso(y, mo, day) > today) y -= 1; // "dec 20" in early December last year
    return isRealDate(y, mo, day) ? iso(y, mo, day) : null;
  }

  for (const { re, date } of rules) {
    const m = re.exec(s.text);
    if (!m) continue;
    const value = date(m);
    if (!value) continue;
    s.mask(m.index, m.index + m[0].length);
    return value > today ? today : value;
  }
  return null;
}

// ── Accounts ────────────────────────────────────────────────────────────────

const GENERIC_ACCOUNT_WORDS = new Set(["card", "account", "payment", "my", "the", "credit", "bank", "of", "and"]);

interface AccountMatch {
  account: AccountOption;
  score: number;
  spans: { start: number; end: number }[];
}

function accountOwner(account: AccountOption): PersonOwner | undefined {
  const name = account.name.toLowerCase();
  return PERSON_OWNERS.find((p) => new RegExp(`\\b${p.toLowerCase()}\\b`).test(name));
}

function takeAccount(
  s: Scratch,
  accounts: AccountOption[],
  sender: PersonOwner,
  categoryWords: Set<string>,
): AccountOption | null {
  // "ending 4521", "**4521", or a bare last four that we know.
  for (const a of accounts) {
    if (!a.lastFour) continue;
    const m = new RegExp(`(?:(?:ending|ends)(?:\\s+(?:in|with))?\\s*|[x*]{2,}\\s*)?\\b${escapeRe(a.lastFour)}\\b`).exec(s.text);
    if (m) {
      s.mask(m.index, m.index + m[0].length);
      return a;
    }
  }

  const matches: AccountMatch[] = [];
  for (const account of accounts) {
    const words = account.name.toLowerCase().replace(/'s\b/g, "").split(/[^a-z0-9&]+/).filter(Boolean);
    const owner = accountOwner(account)?.toLowerCase();
    const core = words.filter((w) => !GENERIC_ACCOUNT_WORDS.has(w) && w !== owner);
    if (!core.length) continue;

    const spans: { start: number; end: number }[] = [];
    let score = 0;
    const clash = core.some((w) => categoryWords.has(w));
    if (clash) {
      // e.g. "Gift Card" vs the Gift category: only the full name counts.
      const full = findPhrase(s.text, words.filter((w) => w !== owner).join(" "));
      if (full) {
        spans.push(full);
        score = core.length;
      }
    } else {
      for (const w of core) {
        const hit = findPhrase(s.text, w);
        if (hit) {
          spans.push(hit);
          score += 1;
        }
      }
      for (const [alias, target] of Object.entries(ACCOUNT_ALIASES)) {
        const hit = core.includes(target) && !spans.length ? findPhrase(s.text, alias) : null;
        if (hit) {
          spans.push(hit);
          score += 1;
        }
      }
    }
    if (!score) continue;

    if (owner) {
      // "jhanvi's visa" names the card; "visa" alone means the sender's own card.
      const named = new RegExp(`\\b${owner}(?:'s)?\\s+(?=\\S)`).exec(s.text);
      if (named && spans.some((sp) => sp.start === named.index + named[0].length)) {
        spans.push({ start: named.index, end: named.index + named[0].length });
        score += 0.5;
      } else if (owner === sender.toLowerCase()) {
        score += 0.25;
      }
    }
    matches.push({ account, score, spans });
  }

  matches.sort((a, b) => b.score - a.score);
  const [best, second] = matches;
  if (!best || (second && second.score === best.score)) return null; // ambiguous: ask later (FFD-33)
  for (const sp of best.spans) s.mask(sp.start, sp.end);
  return best.account;
}

// ── Amount ──────────────────────────────────────────────────────────────────

interface AmountHit {
  value: number;
  marked: boolean; // had $, decimals or k: clearly money
  start: number;
  end: number;
}

function takeAmount(s: Scratch): { value: number; sure: boolean } | null {
  const re = /(?<![\w.:])(\$\s?|cad\s?)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?:\s?(k)\b)?(\s?\$|\s?(?:dollars|bucks|cad)\b)?(?![\w.])/gi;
  const hits: AmountHit[] = [];
  for (let m = re.exec(s.text); m; m = re.exec(s.text)) {
    let value = Number(`${m[2].replace(/,/g, "")}${m[3] ? `.${m[3]}` : ""}`);
    if (m[4]) value *= 1000;
    value = Math.round(value * 100) / 100;
    if (!(value > 0) || value > MAX_AMOUNT) continue;
    const marked = Boolean(m[1] || m[3] || m[4] || m[5]);
    const end = m.index + m[0].length;
    // Times aren't amounts: "at 7", "7pm", "7:30", "by 9".
    const isTime =
      !marked &&
      (/^\s?(?:am|pm)\b|^:\d/.test(s.text.slice(end)) || /\b(?:at|by|around|till|until)\s+$/.test(s.text.slice(0, m.index)));
    if (isTime) continue;
    hits.push({ value, marked, start: m.index, end });
  }
  if (!hits.length) return null;

  const marked = hits.filter((h) => h.marked);
  const pool = marked.length ? marked : hits;
  const pick = pool.reduce((a, b) => (b.value > a.value ? b : a));
  s.mask(pick.start, pick.end);
  return { value: pick.value, sure: pool.length === 1 };
}

// ── Income and categories ───────────────────────────────────────────────────

/** Null: not income. `{ type: null }`: income, but the kind wasn't said. */
function takeIncome(s: Scratch): { type: IncomeType | null } | null {
  for (const { words, type } of INCOME_KEYWORDS) {
    for (const w of [...words].sort((a, b) => b.length - a.length)) {
      if (findPhrase(s.text, w)) return { type };
    }
  }
  return null;
}

interface CategoryCandidate {
  phrase: string;
  category: CategoryOption;
  sub?: string;
  /** 3 = subcategory name, 2 = category name, 1 = keyword */
  tier: number;
}

function expenseCategories(ctx: ParseContext): CategoryOption[] {
  return ctx.categories.filter((c) => c.type !== "income");
}

function byName(ctx: ParseContext, name: string): CategoryOption | undefined {
  const lower = name.toLowerCase();
  return expenseCategories(ctx).find((c) => c.name.toLowerCase() === lower);
}

function buildCandidates(ctx: ParseContext): CategoryCandidate[] {
  const people = new Set(PERSON_OWNERS.map((p) => p.toLowerCase()));
  const categoryNames = new Set(expenseCategories(ctx).map((c) => c.name.toLowerCase()));
  const out: CategoryCandidate[] = [];

  for (const category of expenseCategories(ctx)) {
    if (category.name !== "Other") out.push({ phrase: category.name, category, tier: 2 });
    for (const sub of category.subcategories) {
      if (people.has(sub.toLowerCase())) continue; // "Mobile Bill › Jhanvi" is picked by owner instead
      const parts = sub.split("/").map((p) => p.trim()).filter((p) => p.length >= 3);
      for (const phrase of new Set([sub, ...parts])) {
        if (categoryNames.has(phrase.toLowerCase())) continue; // "Food/…" must not steal the Food category
        out.push({ phrase, category, sub, tier: 3 });
      }
    }
  }

  for (const k of CATEGORY_KEYWORDS) {
    const category = k.categories.map((n) => byName(ctx, n)).find(Boolean);
    if (!category) continue;
    for (const phrase of k.words) out.push({ phrase, category, sub: k.sub, tier: 1 });
  }
  // Longest first, so "uber eats" wins over "uber" and "gas bill" over "gas".
  return out.sort((a, b) => b.phrase.length - a.phrase.length);
}

function takeCategory(s: Scratch, ctx: ParseContext): { category: CategoryOption; sub?: string } | null {
  const found: (CategoryCandidate & { at: number })[] = [];
  for (const c of buildCandidates(ctx)) {
    const hit = findPhrase(s.text, c.phrase);
    if (!hit) continue;
    found.push({ ...c, at: hit.start });
    s.mask(hit.start, hit.end);
  }
  if (!found.length) return null;

  found.sort((a, b) => b.tier - a.tier || a.at - b.at);
  const category = found[0].category;
  const sub = found.find((f) => f.category === category && f.sub && category.subcategories.includes(f.sub))?.sub;
  return { category, sub };
}

// ── Owner ───────────────────────────────────────────────────────────────────

function takeOwner(s: Scratch, sender: PersonOwner): { owner: Owner; span?: { start: number; end: number } } {
  const hits: { owner: Owner; at: number; end: number }[] = [];
  for (const w of FAMILY_WORDS) {
    const m = findPhrase(s.text, w);
    if (m) hits.push({ owner: "Family", at: m.start, end: m.end });
  }
  for (const p of PERSON_OWNERS) {
    const m = new RegExp(`\\b${p.toLowerCase()}(?:'s)?\\b`).exec(s.text);
    if (m) hits.push({ owner: p, at: m.index, end: m.index + m[0].length });
  }
  if (!hits.length) return { owner: sender };
  hits.sort((a, b) => a.at - b.at);
  const first = hits[0];
  s.mask(first.at, first.end);
  return { owner: first.owner, span: { start: first.at, end: first.end } };
}

// ── Notes ───────────────────────────────────────────────────────────────────

const FILLER = new Set(["spent", "paid", "pay", "for", "on", "at", "with", "via", "using", "by", "the", "a", "an", "of", "in", "from"]);

/** What's left of the message after the amount, date and owner, e.g. "groceries costco". */
function notesFrom(original: string, meta: Scratch): string {
  const kept = original
    .split("")
    .map((ch, i) => (meta.text[i] === " " && ch !== " " ? " " : ch))
    .join("");
  const words = kept.split(/\s+/).filter(Boolean);
  while (words.length && FILLER.has(words[0].toLowerCase())) words.shift();
  while (words.length && FILLER.has(words[words.length - 1].toLowerCase())) words.pop();
  const text = words.join(" ").replace(/^[\s,.;:!-]+|[\s,.;:!-]+$/g, "").slice(0, 200);
  return text ? text[0].toUpperCase() + text.slice(1) : "";
}

/** Reads just an amount from a typed answer ("45", "$12.50", "1.2k"). */
export function readAmount(text: string): number | null {
  const s = new Scratch(text.trim().toLowerCase());
  const amount = takeAmount(s);
  // The answer must be only the amount ("45", "$45.50", "it was about 45").
  // "dinner 30" is a new entry, not an answer.
  const rest = s.text.replace(/\b(?:it|it's|its|was|is|about|around|approx|total|only|just|ok|okay)\b/g, "");
  return amount && rest.replace(/[\s.,!~]/g, "").length === 0 ? amount.value : null;
}

/** A typed answer to "which date?": "yesterday", "nov 3", "2026-11-03", "3 days ago". */
export function readDate(text: string, today: string): string | null {
  const s = new Scratch(text.trim().toLowerCase());
  const date = takeDate(s, today);
  // The answer should be (almost) only the date.
  return date && s.text.replace(/[\s.,!]|\bon\b|\bthe\b/g, "").length <= 3 ? date : null;
}

// ── Main ────────────────────────────────────────────────────────────────────

export function parseWithRules(text: string, ctx: ParseContext): RuleParse {
  const original = text.trim().replace(/\s+/g, " ").replace(/[’‘]/g, "'").slice(0, 500);
  const lower = original.toLowerCase();
  // Questions ("dinner at 7?", "how much did we spend?") are chat, not entries.
  if (original.endsWith("?")) return { result: { kind: "not_entry" }, confident: true };
  if (!original || original.startsWith("/") || lower.length !== original.length) {
    return { result: { kind: "not_entry" }, confident: !original || original.startsWith("/") };
  }

  // `work` is consumed step by step. `meta` is a copy taken before the
  // category step (so it still has "costco"), minus the owner word: what's
  // left of it becomes the note.
  const work = new Scratch(lower);
  const categoryWords = new Set(expenseCategories(ctx).flatMap((c) => c.name.toLowerCase().split(/\s+/)));
  const account = takeAccount(work, ctx.accounts, ctx.sender, categoryWords);
  const date = takeDate(work, ctx.today) ?? ctx.today;
  const amount = takeAmount(work);
  const meta = new Scratch(work.text);

  const income = takeIncome(work);
  const category = income ? null : takeCategory(work, ctx);
  const { owner, span } = takeOwner(work, ctx.sender);
  if (span) meta.mask(span.start, span.end);

  const notes = notesFrom(original, meta);
  const shared = {
    date,
    month: date.slice(0, 7),
    owner,
    accountId: account?.id ?? null,
    accountName: account?.name ?? null,
    notes,
  };

  if (!amount) {
    // Named a category or income but no amount: keep what we understood, so
    // the bot only has to ask "how much?".
    if (income) {
      return {
        result: { kind: "unclear", reason: "I couldn't find the amount.", partial: { ...shared, kind: "income", incomeType: income.type, source: notes } },
        confident: true,
      };
    }
    if (category) {
      return {
        result: {
          kind: "unclear",
          reason: "I couldn't find the amount.",
          partial: {
            ...shared,
            kind: "expense",
            categoryId: category.category.id,
            categoryName: category.category.name,
            subcategory: category.sub ?? "",
          },
        },
        confident: true,
      };
    }
    return { result: { kind: "not_entry" }, confident: !/\d/.test(lower) };
  }

  const base = { ...shared, amount: amount.value };

  if (income) {
    return { result: { ...base, kind: "income", incomeType: income.type, source: base.notes }, confident: amount.sure };
  }

  const chosen = category?.category ?? expenseCategories(ctx).find((c) => c.name === "Other");
  if (!chosen) return { result: { kind: "unclear", reason: "I couldn't tell which category that is." }, confident: false };

  // "Mobile Bill › Jhanvi": a subcategory named after the owner.
  const ownerSub = chosen.subcategories.find((sub) => sub.toLowerCase() === owner.toLowerCase());
  const subcategory = category?.sub ?? ownerSub ?? "";

  return {
    result: { ...base, kind: "expense", categoryId: chosen.id, categoryName: chosen.name, subcategory },
    confident: amount.sure && Boolean(category) && chosen.name !== "Other",
  };
}
