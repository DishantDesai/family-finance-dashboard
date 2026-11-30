import type { Owner } from "@/lib/constants/enums";

export const BILLING_CYCLES = ["weekly", "monthly", "quarterly", "yearly"] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const SUBSCRIPTION_STATUSES = ["active", "trial", "paused", "cancelled"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const SUBSCRIPTION_KINDS = [
  "streaming",
  "software",
  "cloud",
  "phone_internet",
  "delivery",
  "fitness",
  "membership",
  "other",
] as const;
export type SubscriptionKind = (typeof SUBSCRIPTION_KINDS)[number];

export const KIND_META = {
  streaming: { label: "Streaming", emoji: "🎬", color: "#e11d48" },
  software: { label: "Software & AI", emoji: "🧠", color: "#7c3aed" },
  cloud: { label: "Cloud storage", emoji: "☁️", color: "#0ea5e9" },
  phone_internet: { label: "Phone & internet", emoji: "📶", color: "#0d9488" },
  delivery: { label: "Delivery", emoji: "🛵", color: "#f97316" },
  fitness: { label: "Fitness", emoji: "💪", color: "#16a34a" },
  membership: { label: "Membership", emoji: "🎟️", color: "#4f46e5" },
  other: { label: "Other", emoji: "🔁", color: "#64748b" },
} as const satisfies Record<SubscriptionKind, { label: string; emoji: string; color: string }>;

export const CYCLE_LABEL = {
  weekly: "week",
  monthly: "month",
  quarterly: "quarter",
  yearly: "year",
} as const satisfies Record<BillingCycle, string>;

interface PopulatedRef {
  _id: string;
  name: string;
  emoji?: string;
  color?: string;
}

export interface Subscription {
  _id: string;
  name: string;
  merchantKey: string;
  detectionKey: string | null;
  amount: number;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
  owner: Owner;
  kind: SubscriptionKind;
  status: SubscriptionStatus;
  accountId: PopulatedRef | null;
  categoryId: PopulatedRef | null;
  recurringExpenseId: string | null;
  startDate: string | null;
  trialEndsAt: string | null;
  cancelledAt: string | null;
  notes: string;
  source: "manual" | "detected";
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

export interface SubscriptionInput {
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
  owner: Owner;
  kind: SubscriptionKind;
  status: SubscriptionStatus;
  accountId?: string | null;
  categoryId?: string | null;
  recurringExpenseId?: string | null;
  trialEndsAt?: string | null;
  notes?: string;
  detectionKey?: string | null;
  merchantKey?: string;
  source?: "manual" | "detected";
}
