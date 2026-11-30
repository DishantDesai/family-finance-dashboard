import type { BillingCycle, SubscriptionKind } from "../models/Subscription";
import type { Owner } from "../config/constants";

export interface DetectionTxn {
  id: string;
  date: Date;
  amount: number;
  owner: Owner;
  categoryId: string | null;
  categoryName: string;
  subcategory: string;
  accountId: string | null;
  notes: string;
  description: string;
  isTemplate: boolean;
  recurringDay: number | null;
}

export interface SubscriptionCandidate {
  detectionKey: string;
  merchantKey: string;
  name: string;
  kind: SubscriptionKind;
  amount: number;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
  owner: Owner;
  accountId: string | null;
  categoryId: string | null;
  recurringExpenseId: string | null;
  chargeCount: number;
  firstChargeDate: string | null;
  lastChargeDate: string | null;
  confidence: "high" | "medium" | "low";
  likelyCancelled: boolean;
  reasons: string[];
}

export interface TrackedSubscriptionRef {
  merchantKey: string;
  detectionKey: string | null;
  amount: number;
  recurringExpenseId: string | null;
}

interface KnownMerchant {
  name: string;
  kind: SubscriptionKind;
  pattern: RegExp;
}

// Order matters: specific patterns must precede broader ones that would also match
// (e.g. "BELL MEDIA" is Crave, not a Bell phone bill; "GOOGLE *WPS OFFICE" is not Google One).
const KNOWN_MERCHANTS: KnownMerchant[] = [
  { name: "Claude", kind: "software", pattern: /ANTHROPIC|\bCLAUDE\b/ },
  { name: "ChatGPT", kind: "software", pattern: /OPENAI|CHATGPT/ },
  { name: "Netflix", kind: "streaming", pattern: /NETFLIX/ },
  { name: "Spotify", kind: "streaming", pattern: /SPOTIFY/ },
  { name: "Disney+", kind: "streaming", pattern: /DISNEY/ },
  { name: "YouTube Premium", kind: "streaming", pattern: /YOUTUBE/ },
  { name: "Crave", kind: "streaming", pattern: /\bCRAVE\b|BELL MEDIA/ },
  { name: "Apple TV+", kind: "streaming", pattern: /APPLE ?TV/ },
  { name: "Paramount+", kind: "streaming", pattern: /PARAMOUNT/ },
  { name: "Audible", kind: "streaming", pattern: /AUDIBLE/ },
  { name: "Kindle Unlimited", kind: "streaming", pattern: /KINDLE UNLIMITED/ },
  { name: "Amazon Prime", kind: "membership", pattern: /PRIME MEMBER|AMAZON PRIME|AMZN PRIME|PRIME VIDEO|\bPRIME\b/ },
  { name: "iCloud", kind: "cloud", pattern: /ICLOUD/ },
  { name: "Google One", kind: "cloud", pattern: /GOOGLE ?(ONE|STORAGE)/ },
  { name: "Dropbox", kind: "cloud", pattern: /DROPBOX/ },
  { name: "WPS Office", kind: "software", pattern: /WPS OFFICE/ },
  { name: "Microsoft", kind: "software", pattern: /MICROSOFT|MSFT|OFFICE ?365|XBOX/ },
  { name: "Adobe", kind: "software", pattern: /ADOBE/ },
  { name: "Canva", kind: "software", pattern: /CANVA/ },
  { name: "Notion", kind: "software", pattern: /NOTION/ },
  { name: "CapCut", kind: "software", pattern: /CAPCUT/ },
  { name: "LinkedIn Premium", kind: "software", pattern: /LINKEDIN/ },
  { name: "GitHub", kind: "software", pattern: /GITHUB/ },
  { name: "Duolingo", kind: "software", pattern: /DUOLINGO/ },
  { name: "Discord Nitro", kind: "membership", pattern: /DISCORD/ },
  { name: "Patreon", kind: "membership", pattern: /PATREON/ },
  { name: "Twitch", kind: "membership", pattern: /TWITCH/ },
  { name: "PlayStation Plus", kind: "membership", pattern: /PLAYSTATION|SONY INTERACTIVE/ },
  { name: "Nintendo Online", kind: "membership", pattern: /NINTENDO/ },
  { name: "Whop membership", kind: "membership", pattern: /\bWHOP\b/ },
  { name: "Costco Membership", kind: "membership", pattern: /COSTCO MEMBER/ },
  { name: "Uber One", kind: "delivery", pattern: /UBER ?ONE/ },
  { name: "DashPass", kind: "delivery", pattern: /DASHPASS/ },
  { name: "Instacart+", kind: "delivery", pattern: /INSTACART ?(\+|PLUS)/ },
  { name: "GoodLife Fitness", kind: "fitness", pattern: /GOODLIFE/ },
  { name: "Planet Fitness", kind: "fitness", pattern: /PLANET FITNESS/ },
  { name: "Fizz", kind: "phone_internet", pattern: /\bFIZZ\b/ },
  { name: "Fido", kind: "phone_internet", pattern: /\bFIDO\b/ },
  { name: "Rogers", kind: "phone_internet", pattern: /\bROGERS\b/ },
  { name: "Bell", kind: "phone_internet", pattern: /\bBELL (CANADA|MOBILITY)\b/ },
  { name: "Telus", kind: "phone_internet", pattern: /\bTELUS\b/ },
  { name: "Koodo", kind: "phone_internet", pattern: /KOODO/ },
  { name: "Virgin Plus", kind: "phone_internet", pattern: /VIRGIN (PLUS|MOBILE)/ },
  { name: "Freedom Mobile", kind: "phone_internet", pattern: /FREEDOM MOBILE/ },
  { name: "Vidéotron", kind: "phone_internet", pattern: /VIDEOTRON/ },
  { name: "Public Mobile", kind: "phone_internet", pattern: /PUBLIC MOBILE/ },
  { name: "Chatr", kind: "phone_internet", pattern: /\bCHATR\b/ },
  { name: "Lucky Mobile", kind: "phone_internet", pattern: /LUCKY MOBILE/ },
  { name: "Apple subscription", kind: "other", pattern: /APPLE\.COM ?\/? ?BILL/ },
  { name: "Google Play subscription", kind: "other", pattern: /^GOOGLE \*/ },
];

const SUBSCRIPTION_CATEGORY = /SUBSCRI|STREAMING|\bOTT\b|MEMBERSHIP|SOFTWARE/;
const TELECOM_CATEGORY = /WIFI|WI-FI|INTERNET|MOBILE|PHONE|CELL/;
// Regular, fixed-amount charges in these categories are bills or habits, not subscriptions.
const NON_SUBSCRIPTION_CATEGORY =
  /RENT|MORTGAGE|INSURANCE|GROCER|FOOD|DINING|LUNCH|LAUNDRY|TRANSPORT|TRIP|TRAVEL|FAMILY|MEDIC|HEALTH|ELECTRIC|HYDRO|SALARY|GIFT|SHOPPING|APPAREL|BEAUTY|HOUSEHOLD|IMMIGRATION/;

const CYCLE_DAYS: Record<BillingCycle, number> = {
  weekly: 7,
  monthly: 30.44,
  quarterly: 91.31,
  yearly: 365.25,
};

const CYCLE_RANGES: { cycle: BillingCycle; min: number; max: number }[] = [
  { cycle: "weekly", min: 5, max: 9 },
  { cycle: "monthly", min: 24, max: 37 },
  { cycle: "quarterly", min: 80, max: 100 },
  { cycle: "yearly", min: 350, max: 380 },
];

export const MONTHLY_FACTOR: Record<BillingCycle, number> = {
  weekly: 52 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
};

const DAY_MS = 86_400_000;
const AMOUNT_TOLERANCE = 0.15;

type Signal = "known" | "category" | "telecom" | "generic";

interface Classified {
  txn: DetectionTxn;
  merchantKey: string;
  name: string;
  kind: SubscriptionKind;
  signal: Signal;
  knownName: string | null;
}

// Transaction dates are stored as UTC calendar days, so all day math here stays in UTC — local
// getters would shift a "2026-08-01T00:00Z" charge to July 31 in North American time zones.
export function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function toIsoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function normalizeMerchant(text: string): string {
  const cleaned = text
    .toUpperCase()
    .replace(/\b(SUBSCRIPTIONS?|SUB|MEMBERSHIP|MONTHLY|PAYMENT|RECURRING)\b/g, " ")
    .replace(/[^A-Z ]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  return cleaned.slice(0, 2).join(" ");
}

export function matchKnownMerchant(text: string): KnownMerchant | null {
  const upper = text.toUpperCase();
  return KNOWN_MERCHANTS.find((m) => m.pattern.test(upper)) ?? null;
}

export function merchantKeyForName(name: string): string {
  const known = matchKnownMerchant(name);
  return known ? `k:${known.name}` : `g:${normalizeMerchant(name)}`;
}

function kindFromSubcategory(sub: string): SubscriptionKind {
  const s = sub.toUpperCase();
  if (/OTT|STREAM|MOVIE|MUSIC|VIDEO/.test(s)) return "streaming";
  if (/DELIVERY|FOOD|GROCERY/.test(s)) return "delivery";
  if (/GYM|FITNESS/.test(s)) return "fitness";
  return "other";
}

function genericLabel(txn: DetectionTxn): string {
  if (txn.notes.trim()) return titleCase(txn.notes.trim());
  if (txn.description.trim()) return titleCase(normalizeMerchant(txn.description) || txn.description);
  return txn.subcategory ? `${txn.categoryName} · ${txn.subcategory}` : txn.categoryName;
}

function classify(txn: DetectionTxn): Classified | null {
  const text = `${txn.notes} ${txn.description}`;
  const category = `${txn.categoryName} ${txn.subcategory}`.toUpperCase();
  const known = matchKnownMerchant(text);

  if (known) {
    return {
      txn,
      merchantKey: `k:${known.name}`,
      name: known.name,
      kind: known.kind,
      signal: "known",
      knownName: known.name,
    };
  }

  const label = genericLabel(txn);
  const merchantKey = `g:${normalizeMerchant(label) || normalizeMerchant(txn.categoryName)}`;

  if (SUBSCRIPTION_CATEGORY.test(category)) {
    return { txn, merchantKey, name: label, kind: kindFromSubcategory(txn.subcategory), signal: "category", knownName: null };
  }
  if (TELECOM_CATEGORY.test(category)) {
    return { txn, merchantKey, name: label, kind: "phone_internet", signal: "telecom", knownName: null };
  }
  if (NON_SUBSCRIPTION_CATEGORY.test(category)) return null;
  if (!txn.notes.trim() && !txn.description.trim()) return null;
  return { txn, merchantKey, name: label, kind: "other", signal: "generic", knownName: null };
}

/** Clusters a merchant's charges by price, so one merchant billing two plans (e.g. a phone
 *  line and home internet from the same carrier) yields two subscriptions. */
function clusterByAmount(items: Classified[]): Classified[][] {
  const sorted = [...items].sort((a, b) => a.txn.amount - b.txn.amount);
  const clusters: Classified[][] = [];
  for (const item of sorted) {
    const current = clusters[clusters.length - 1];
    const anchor = current?.[current.length - 1]?.txn.amount;
    if (current && anchor !== undefined && item.txn.amount <= anchor * (1 + AMOUNT_TOLERANCE)) {
      current.push(item);
    } else {
      clusters.push([item]);
    }
  }
  return mergeSequentialClusters(clusters);
}

/** Price clusters that follow one another in time are one subscription whose price changed;
 *  clusters that overlap in time are genuinely separate plans. */
function mergeSequentialClusters(clusters: Classified[][]): Classified[][] {
  const span = (c: Classified[]) => {
    const times = c.map((i) => i.txn.date.getTime());
    return { start: Math.min(...times), end: Math.max(...times) };
  };
  const byStart = [...clusters].sort((a, b) => span(a).start - span(b).start);
  const merged: Classified[][] = [];
  for (const cluster of byStart) {
    const prev = merged[merged.length - 1];
    if (prev && span(prev).end < span(cluster).start) prev.push(...cluster);
    else merged.push([...cluster]);
  }
  return merged;
}

/** The same charge often exists twice — posted from a recurring template and again from a
 *  statement import — so charges within 3 days of each other at the same price count once. */
function dedupeCharges(items: Classified[]): Classified[] {
  const sorted = [...items].sort((a, b) => a.txn.date.getTime() - b.txn.date.getTime());
  const out: Classified[] = [];
  for (const item of sorted) {
    const prev = out[out.length - 1];
    if (
      prev &&
      Math.abs(item.txn.date.getTime() - prev.txn.date.getTime()) <= 3 * DAY_MS &&
      Math.abs(item.txn.amount - prev.txn.amount) < 0.01
    ) {
      continue;
    }
    out.push(item);
  }
  return out;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function detectCycle(charges: Classified[]): { cycle: BillingCycle; regular: boolean } | null {
  if (charges.length < 2) return null;
  const intervals: number[] = [];
  for (let i = 1; i < charges.length; i++) {
    intervals.push((charges[i].txn.date.getTime() - charges[i - 1].txn.date.getTime()) / DAY_MS);
  }
  const med = median(intervals);
  const range = CYCLE_RANGES.find((r) => med >= r.min && med <= r.max);
  if (!range) return null;
  // A missed month (e.g. a statement that was never imported) shows up as a double interval —
  // still consistent with the cycle, so it shouldn't count against regularity.
  const fits = intervals.filter((iv) => {
    const ratio = iv / CYCLE_DAYS[range.cycle];
    const nearest = Math.max(1, Math.round(ratio));
    return Math.abs(ratio - nearest) <= 0.2;
  }).length;
  return { cycle: range.cycle, regular: fits / intervals.length >= 0.6 };
}

export function addCycle(date: Date, cycle: BillingCycle): Date {
  const next = new Date(date);
  if (cycle === "weekly") {
    next.setUTCDate(next.getUTCDate() + 7);
    return next;
  }
  const months = cycle === "monthly" ? 1 : cycle === "quarterly" ? 3 : 12;
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

/** Advances a renewal date past `today` one billing cycle at a time. */
export function rollForward(date: Date, cycle: BillingCycle, today: Date): Date {
  let next = new Date(date);
  const floor = startOfDay(today);
  for (let guard = 0; next < floor && guard < 1000; guard++) next = addCycle(next, cycle);
  return next;
}

function nextFromRecurringDay(day: number, today: Date): Date {
  const t = startOfDay(today);
  const thisMonth = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), day));
  return thisMonth >= t ? thisMonth : new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, day));
}

function mostCommon<T>(values: T[]): T {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = values[0];
  let bestCount = 0;
  for (const [v, c] of counts) {
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface Draft {
  merchantKey: string;
  knownName: string | null;
  name: string;
  kind: SubscriptionKind;
  signal: Signal;
  template: Classified | null;
  charges: Classified[];
  cycle: BillingCycle | null;
  regular: boolean;
}

function canMerge(template: Draft, group: Draft): boolean {
  const tAmount = template.template!.txn.amount;
  const gAmount = group.charges[group.charges.length - 1].txn.amount;
  const groupOwner = mostCommon(group.charges.map((c) => c.txn.owner));
  if (
    template.merchantKey === group.merchantKey &&
    template.template!.txn.owner === groupOwner &&
    Math.abs(gAmount - tAmount) <= tAmount * AMOUNT_TOLERANCE
  ) {
    return true;
  }
  // Two different recognized services can share a price point (Prime and Uber One are both $11.49).
  const conflictingMerchants =
    template.knownName !== null && group.knownName !== null && template.knownName !== group.knownName;
  if (Math.abs(gAmount - tAmount) < 0.01 && !conflictingMerchants) return true;
  // A generic "Mobile Bill" template and the carrier's statement charges describe the same line.
  return (
    !template.knownName &&
    template.kind === "phone_internet" &&
    group.kind === "phone_internet" &&
    template.template!.txn.owner === groupOwner &&
    Math.abs(gAmount - tAmount) <= tAmount * AMOUNT_TOLERANCE
  );
}

function isStale(lastCharge: Date, cycle: BillingCycle, today: Date): boolean {
  const ageDays = (startOfDay(today).getTime() - lastCharge.getTime()) / DAY_MS;
  return ageDays > CYCLE_DAYS[cycle] * 2 + 10;
}

function isTracked(c: SubscriptionCandidate, tracked: TrackedSubscriptionRef[]): boolean {
  return tracked.some(
    (t) =>
      t.detectionKey === c.detectionKey ||
      (c.recurringExpenseId !== null && t.recurringExpenseId === c.recurringExpenseId) ||
      (t.merchantKey === c.merchantKey && Math.abs(t.amount - c.amount) <= t.amount * AMOUNT_TOLERANCE),
  );
}

export function detectSubscriptions(
  txns: DetectionTxn[],
  tracked: TrackedSubscriptionRef[],
  dismissedKeys: Set<string>,
  today: Date = new Date(),
): SubscriptionCandidate[] {
  const classified = txns.map(classify).filter((c): c is Classified => c !== null);

  const templates: Draft[] = classified
    .filter((c) => c.txn.isTemplate && c.signal !== "generic")
    .map((c) => ({
      merchantKey: c.merchantKey,
      knownName: c.knownName,
      name: c.name,
      kind: c.kind,
      signal: c.signal,
      template: c,
      charges: [],
      cycle: "monthly",
      regular: true,
    }));

  const byMerchant = new Map<string, Classified[]>();
  for (const c of classified) {
    if (c.txn.isTemplate) continue;
    // Generic keys come from category names ("Mobile Bill"), which each person reuses for their
    // own line — only a recognized merchant is safe to pool across owners.
    const groupKey = c.knownName ? c.merchantKey : `${c.merchantKey}|${c.txn.owner}`;
    const list = byMerchant.get(groupKey) ?? [];
    list.push(c);
    byMerchant.set(groupKey, list);
  }

  const groups: Draft[] = [];
  for (const items of byMerchant.values()) {
    for (const cluster of clusterByAmount(items)) {
      const charges = dedupeCharges(cluster);
      const detected = detectCycle(charges);
      const first = charges[0];
      groups.push({
        merchantKey: first.merchantKey,
        knownName: first.knownName,
        name: first.name,
        kind: first.kind,
        signal: first.signal,
        template: null,
        charges,
        cycle: detected?.cycle ?? null,
        regular: detected?.regular ?? false,
      });
    }
  }

  const standalone: Draft[] = [];
  for (const group of groups) {
    const target = templates.find((t) => canMerge(t, group));
    if (target) {
      target.charges.push(...group.charges);
      if (!target.knownName && group.knownName) {
        target.name = `${group.knownName} (${target.name})`;
        target.knownName = group.knownName;
      }
    } else {
      standalone.push(group);
    }
  }

  const candidates: SubscriptionCandidate[] = [];

  for (const draft of [...templates, ...standalone]) {
    const charges = dedupeCharges(draft.charges);
    const last = charges[charges.length - 1];
    const reasons: string[] = [];
    let confidence: SubscriptionCandidate["confidence"];
    let cycle: BillingCycle;
    let nextRenewal: Date;
    let amount: number;
    let likelyCancelled = false;

    if (draft.template) {
      const t = draft.template.txn;
      cycle = "monthly";
      amount = last && last.txn.date > t.date ? last.txn.amount : t.amount;
      nextRenewal = nextFromRecurringDay(t.recurringDay ?? t.date.getUTCDate(), today);
      reasons.push("Set up as a recurring expense");
      confidence = draft.signal === "telecom" ? "medium" : "high";
    } else {
      if (draft.signal === "generic") {
        const amounts = charges.map((c) => c.txn.amount);
        const spread = (Math.max(...amounts) - Math.min(...amounts)) / Math.max(...amounts);
        if (charges.length < 3 || !draft.regular || spread > 0.05) continue;
      } else if (charges.length >= 2 && !draft.cycle) {
        continue;
      }
      cycle = draft.cycle ?? "monthly";
      likelyCancelled = isStale(last.txn.date, cycle, today);
      if (likelyCancelled && draft.signal === "generic") continue;
      amount = last.txn.amount;
      nextRenewal = rollForward(addCycle(startOfDay(last.txn.date), cycle), cycle, today);
      if (draft.signal === "generic") confidence = "low";
      else if (charges.length >= 2 && draft.regular) confidence = draft.signal === "telecom" ? "medium" : "high";
      else confidence = charges.length >= 2 ? "medium" : "low";
    }

    if (charges.length >= 2) {
      reasons.push(`Charged ${charges.length} times${draft.cycle && !draft.template ? `, about ${cycle}` : ""}`);
    } else if (charges.length === 1) {
      reasons.push("Charged once so far — billing cycle is a guess");
    }
    const firstAmount = charges[0]?.txn.amount;
    if (firstAmount !== undefined && last && Math.abs(last.txn.amount - firstAmount) > firstAmount * 0.01) {
      reasons.push(`Price changed from $${firstAmount.toFixed(2)} to $${last.txn.amount.toFixed(2)}`);
    }
    if (likelyCancelled && last) {
      reasons.push(`No charge since ${toIsoDay(last.txn.date)} — may already be cancelled`);
    }
    if (draft.signal === "known") reasons.push("Known subscription service");
    if (draft.signal === "category") reasons.push("Filed under a subscription category");
    if (draft.signal === "telecom") reasons.push("Phone or internet bill");

    const samples = draft.template ? [draft.template, ...charges] : charges;
    const owner = draft.template?.txn.owner ?? mostCommon(samples.map((s) => s.txn.owner));
    const accountIds = samples.map((s) => s.txn.accountId).filter((a): a is string => Boolean(a));
    const categoryIds = samples.map((s) => s.txn.categoryId).filter((c): c is string => Boolean(c));

    candidates.push({
      detectionKey: `${draft.merchantKey}@${Math.round(amount)}`,
      merchantKey: draft.merchantKey,
      name: draft.name,
      kind: draft.kind,
      amount: round2(amount),
      billingCycle: cycle,
      nextRenewalDate: toIsoDay(nextRenewal),
      owner,
      accountId: accountIds.length ? mostCommon(accountIds) : null,
      categoryId: categoryIds.length ? mostCommon(categoryIds) : null,
      recurringExpenseId: draft.template?.txn.id ?? null,
      chargeCount: charges.length,
      firstChargeDate: charges[0] ? toIsoDay(charges[0].txn.date) : null,
      lastChargeDate: last ? toIsoDay(last.txn.date) : null,
      confidence,
      likelyCancelled,
      reasons,
    });
  }

  const order = { high: 0, medium: 1, low: 2 } as const;
  return candidates
    .filter((c) => !dismissedKeys.has(c.detectionKey) && !isTracked(c, tracked))
    .sort(
      (a, b) =>
        Number(a.likelyCancelled) - Number(b.likelyCancelled) ||
        order[a.confidence] - order[b.confidence] ||
        b.amount - a.amount,
    );
}
