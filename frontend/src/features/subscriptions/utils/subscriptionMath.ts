import type { Owner } from "@/lib/constants/enums";
import type {
  BillingCycle,
  Subscription,
  SubscriptionCandidate,
  SubscriptionInput,
} from "../types/subscription.types";

const MONTHLY_FACTOR = {
  weekly: 52 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
} as const satisfies Record<BillingCycle, number>;

const DAY_MS = 86_400_000;

export function monthlyCost(sub: Pick<Subscription, "amount" | "billingCycle">): number {
  return sub.amount * MONTHLY_FACTOR[sub.billingCycle];
}

/** Whole days from today until an ISO date, comparing calendar days in UTC — the API stores
 *  renewal dates as UTC midnight, so local-time math would be off by one in North America. */
export function daysUntil(isoDate: string): number {
  const target = new Date(isoDate);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const targetUtc = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  return Math.round((targetUtc - todayUtc) / DAY_MS);
}

export function formatDay(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function todayIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
    .toISOString()
    .slice(0, 10);
}

/** Subscriptions you're paying for or will be once a trial converts. */
export function isLive(sub: Subscription): boolean {
  return sub.status === "active" || sub.status === "trial";
}

export interface SubscriptionSummary {
  liveCount: number;
  trialCount: number;
  monthlyTotal: number;
  yearlyTotal: number;
  byOwner: { owner: Owner; monthly: number; count: number }[];
  renewingThisWeek: Subscription[];
  trialsEndingSoon: Subscription[];
}

export function summarize(subs: Subscription[]): SubscriptionSummary {
  const live = subs.filter(isLive);
  // A trial costs nothing yet; counting it would overstate today's spend.
  const paying = live.filter((s) => s.status === "active");
  const monthlyTotal = paying.reduce((sum, s) => sum + monthlyCost(s), 0);

  const ownerMap = new Map<Owner, { monthly: number; count: number }>();
  for (const s of paying) {
    const entry = ownerMap.get(s.owner) ?? { monthly: 0, count: 0 };
    entry.monthly += monthlyCost(s);
    entry.count += 1;
    ownerMap.set(s.owner, entry);
  }

  return {
    liveCount: live.length,
    trialCount: live.length - paying.length,
    monthlyTotal,
    yearlyTotal: monthlyTotal * 12,
    byOwner: [...ownerMap.entries()]
      .map(([owner, v]) => ({ owner, ...v }))
      .sort((a, b) => b.monthly - a.monthly),
    renewingThisWeek: paying.filter((s) => {
      const d = daysUntil(s.nextRenewalDate);
      return d >= 0 && d <= 7;
    }),
    trialsEndingSoon: live.filter(
      (s) => s.status === "trial" && s.trialEndsAt !== null && daysUntil(s.trialEndsAt) <= 7,
    ),
  };
}

export function candidateToInput(c: SubscriptionCandidate): SubscriptionInput {
  return {
    name: c.name,
    amount: c.amount,
    billingCycle: c.billingCycle,
    nextRenewalDate: c.nextRenewalDate,
    owner: c.owner,
    kind: c.kind,
    status: c.likelyCancelled ? "cancelled" : "active",
    accountId: c.accountId,
    categoryId: c.categoryId,
    recurringExpenseId: c.recurringExpenseId,
    detectionKey: c.detectionKey,
    merchantKey: c.merchantKey,
    source: "detected",
  };
}
