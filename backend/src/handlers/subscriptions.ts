import { APIGatewayProxyEventV2 } from "aws-lambda";
import { z } from "zod";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { OWNERS, type Owner } from "../config/constants";
import {
  Subscription,
  BILLING_CYCLES,
  SUBSCRIPTION_KINDS,
  SUBSCRIPTION_STATUSES,
} from "../models/Subscription";
import { SubscriptionDismissal } from "../models/SubscriptionDismissal";
import { Expense } from "../models/Expense";
import { ImportBatch } from "../models/ImportBatch";
import "../models/Category"; // Register schema for .populate()
import "../models/PaymentAccount"; // Register schema for .populate()
import {
  detectSubscriptions,
  merchantKeyForName,
  rollForward,
  startOfDay,
  type DetectionTxn,
} from "../utils/subscriptionDetection";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const subscriptionSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  amount: z.number().finite().min(0).max(1_000_000),
  billingCycle: z.enum(BILLING_CYCLES),
  nextRenewalDate: z.coerce.date(),
  owner: z.enum(OWNERS),
  kind: z.enum(SUBSCRIPTION_KINDS).default("other"),
  status: z.enum(SUBSCRIPTION_STATUSES).default("active"),
  accountId: objectId.nullable().optional(),
  categoryId: objectId.nullable().optional(),
  recurringExpenseId: objectId.nullable().optional(),
  startDate: z.coerce.date().nullable().optional(),
  trialEndsAt: z.coerce.date().nullable().optional(),
  notes: z.string().max(500).optional(),
  detectionKey: z.string().max(200).nullable().optional(),
  merchantKey: z.string().max(200).optional(),
  source: z.enum(["manual", "detected"]).default("manual"),
});

const updateSchema = subscriptionSchema.partial();

const dismissSchema = z.object({ detectionKey: z.string().min(1).max(200) });

const DETECTION_LOOKBACK_MONTHS = 24;

function firstIssue(err: z.ZodError): string {
  const issue = err.issues[0];
  return issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid request";
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Expired trials convert to paid and past renewal dates advance, so the list never shows
 *  a renewal "due" in the past. Changes are persisted so every reader agrees. */
async function refreshSchedules(): Promise<void> {
  const today = new Date();
  const startOfToday = startOfDay(today);
  const stale = await Subscription.find({
    $or: [
      { status: { $in: ["active", "trial"] }, nextRenewalDate: { $lt: startOfToday } },
      { status: "trial", trialEndsAt: { $lt: startOfToday } },
    ],
  });
  if (stale.length === 0) return;

  for (const sub of stale) {
    if (sub.status === "trial" && sub.trialEndsAt && sub.trialEndsAt < startOfToday) {
      sub.status = "active";
      sub.nextRenewalDate = sub.trialEndsAt;
    }
    sub.nextRenewalDate = rollForward(sub.nextRenewalDate, sub.billingCycle, today);
  }
  await Subscription.bulkSave(stale);
}

export async function getAll() {
  try {
    await dbConnect();
    await refreshSchedules();
    const subs = await Subscription.find()
      .populate("accountId", "name emoji color lastFour")
      .populate("categoryId", "name emoji color")
      .sort({ nextRenewalDate: 1 })
      .lean();
    return success(subs);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to fetch subscriptions");
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const parsed = subscriptionSchema.safeParse(parseBody(event));
    if (!parsed.success) return error(firstIssue(parsed.error), 400);
    const body = parsed.data;

    if (body.status === "trial" && !body.trialEndsAt) {
      return error("trialEndsAt is required for a trial", 400);
    }

    const sub = await Subscription.create({
      ...body,
      merchantKey: body.merchantKey ?? merchantKeyForName(body.name),
      accountId: body.accountId ?? null,
      categoryId: body.categoryId ?? null,
      recurringExpenseId: body.recurringExpenseId ?? null,
      detectionKey: body.detectionKey ?? null,
      cancelledAt: body.status === "cancelled" ? new Date() : null,
    });
    return success(sub.toObject(), 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to create subscription");
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id || !objectId.safeParse(id).success) return error("Valid subscription id required", 400);

    const parsed = updateSchema.safeParse(parseBody(event));
    if (!parsed.success) return error(firstIssue(parsed.error), 400);
    const updates = parsed.data;

    const sub = await Subscription.findById(id);
    if (!sub) return error("Subscription not found", 404);

    if (updates.status && updates.status !== sub.status) {
      sub.cancelledAt = updates.status === "cancelled" ? new Date() : null;
    }
    sub.set(updates);
    if (sub.status === "trial" && !sub.trialEndsAt) {
      return error("trialEndsAt is required for a trial", 400);
    }
    await sub.save();
    return success(sub.toObject());
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to update subscription");
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id || !objectId.safeParse(id).success) return error("Valid subscription id required", 400);
    const sub = await Subscription.findByIdAndDelete(id);
    if (!sub) return error("Subscription not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to delete subscription");
  }
}

interface LeanCategory {
  _id: { toString(): string };
  name: string;
}

export async function getCandidates() {
  try {
    await dbConnect();
    const since = new Date();
    since.setMonth(since.getMonth() - DETECTION_LOOKBACK_MONTHS);

    const [expenses, batches, tracked, dismissals] = await Promise.all([
      Expense.find({ $or: [{ date: { $gte: since } }, { isRecurring: true }] })
        .populate<{ categoryId: LeanCategory | null }>("categoryId", "name")
        .select("amount owner categoryId subcategory date notes description accountId isRecurring recurringDay")
        .lean(),
      ImportBatch.find({ status: "committed", createdAt: { $gte: since } })
        .select("rows.date rows.amount rows.owner rows.description rows.type rows.status")
        .lean(),
      Subscription.find().select("merchantKey detectionKey amount recurringExpenseId").lean(),
      SubscriptionDismissal.find().select("detectionKey").lean(),
    ]);

    // Expenses imported before descriptions were stored only kept the user's notes, so the
    // statement's merchant text is recovered from the committed import rows they came from.
    const importedDescriptions = new Map<string, string[]>();
    for (const batch of batches) {
      for (const row of batch.rows) {
        if (row.type !== "expense" || row.status !== "confirmed" || !row.description) continue;
        const key = `${dayKey(new Date(row.date))}|${row.amount}|${row.owner}`;
        const list = importedDescriptions.get(key) ?? [];
        list.push(row.description);
        importedDescriptions.set(key, list);
      }
    }

    const txns: DetectionTxn[] = expenses.map((e) => {
      let description = e.description ?? "";
      if (!description && !e.isRecurring) {
        const key = `${dayKey(new Date(e.date))}|${e.amount}|${e.owner}`;
        description = importedDescriptions.get(key)?.shift() ?? "";
      }
      return {
        id: String(e._id),
        date: new Date(e.date),
        amount: e.amount,
        owner: e.owner as Owner,
        categoryId: e.categoryId ? String(e.categoryId._id) : null,
        categoryName: e.categoryId?.name ?? "",
        subcategory: e.subcategory && e.subcategory !== "undefined" ? e.subcategory : "",
        accountId: e.accountId ? String(e.accountId) : null,
        notes: e.notes ?? "",
        description,
        isTemplate: Boolean(e.isRecurring),
        recurringDay: e.isRecurring ? e.recurringDay ?? null : null,
      };
    });

    const candidates = detectSubscriptions(
      txns,
      tracked.map((t) => ({
        merchantKey: t.merchantKey,
        detectionKey: t.detectionKey ?? null,
        amount: t.amount,
        recurringExpenseId: t.recurringExpenseId ? String(t.recurringExpenseId) : null,
      })),
      new Set(dismissals.map((d) => d.detectionKey)),
    );
    return success(candidates);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to detect subscriptions");
  }
}

export async function dismissCandidate(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const parsed = dismissSchema.safeParse(parseBody(event));
    if (!parsed.success) return error(firstIssue(parsed.error), 400);
    await SubscriptionDismissal.updateOne(
      { detectionKey: parsed.data.detectionKey },
      { $setOnInsert: { detectionKey: parsed.data.detectionKey } },
      { upsert: true },
    );
    return success({ dismissed: true });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to dismiss suggestion");
  }
}

export async function restoreDismissed() {
  try {
    await dbConnect();
    const result = await SubscriptionDismissal.deleteMany({});
    return success({ restored: result.deletedCount });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to restore suggestions");
  }
}
