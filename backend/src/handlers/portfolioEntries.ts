import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { PortfolioEntry, EntryType } from "../models/PortfolioEntry";
import {
  PortfolioAccount,
  PortfolioAccountType,
  PortfolioOwner,
  GICDetails,
} from "../models/PortfolioAccount";
import { monthFromDate } from "../utils/recurring";

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const MATURITY_ALERT_DAYS = 60;

type PortfolioAccountLean = {
  _id: unknown;
  type: PortfolioAccountType;
  owner: PortfolioOwner;
  name: string;
  institution?: string;
  accountSubtype?: string;
  gic?: GICDetails;
  isActive: boolean;
};

interface CreateEntryBody {
  accountId: string;
  date: string;
  month?: string;
  type: EntryType;
  amount: number;
  notes?: string;
  recurringConfigId?: string;
}

export async function getByAccount(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const accountId = event.pathParameters?.id;
    if (!accountId) return error("Account id required", 400);
    const { month, from, to } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = { accountId };
    if (month) {
      filter.month = month;
    } else if (from || to) {
      const m: Record<string, string> = {};
      if (from) m.$gte = from;
      if (to) m.$lte = to;
      filter.month = m;
    }
    const entries = await PortfolioEntry.find(filter)
      .sort({ date: -1 })
      .lean();
    return success(entries);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to fetch entries"
    );
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<CreateEntryBody>(event);

    if (!body.accountId || !body.date || !body.type || body.amount === undefined) {
      return error("accountId, date, type, and amount are required", 400);
    }

    const account = await PortfolioAccount.findById(body.accountId).lean();
    if (!account) return error("Portfolio account not found", 404);

    const date = new Date(body.date);
    if (Number.isNaN(date.getTime())) return error("Invalid date", 400);

    const month = body.month || monthFromDate(date);

    const entry = await PortfolioEntry.create({
      accountId: body.accountId,
      date,
      month,
      type: body.type,
      amount: body.amount,
      notes: body.notes ?? "",
      recurringConfigId: body.recurringConfigId,
    });

    return success(entry.toObject(), 201);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to create entry"
    );
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Entry id required", 400);
    const body = parseBody<Partial<CreateEntryBody>>(event);

    const updates: Record<string, unknown> = { ...body };
    if (body.date) {
      const d = new Date(body.date);
      if (Number.isNaN(d.getTime())) return error("Invalid date", 400);
      updates.date = d;
      if (!body.month) updates.month = monthFromDate(d);
    }

    const entry = await PortfolioEntry.findByIdAndUpdate(id, updates, {
      new: true,
    }).lean();
    if (!entry) return error("Entry not found", 404);
    return success(entry);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to update entry"
    );
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Entry id required", 400);
    const entry = await PortfolioEntry.findByIdAndDelete(id);
    if (!entry) return error("Entry not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to delete entry"
    );
  }
}

/**
 * Per-account aggregation + grand totals for a given month.
 * - latestBalance: latest balance_snapshot where month <= requested month
 * - monthContributions: contribution + bonus_contribution for the requested month
 * - monthEmployerMatch: employer_match for the requested month
 * - ytdContributions: contribution + bonus_contribution YTD up to requested month
 * For GIC accounts, latestBalance falls back to principal (stored on account).
 */
export async function getSummary(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = event.queryStringParameters || {};
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return error("Query param 'month' (YYYY-MM) is required", 400);
    }

    const year = month.slice(0, 4);
    const yearStart = `${year}-01`;

    const accounts = await PortfolioAccount.find({
      isActive: true,
    }).lean<PortfolioAccountLean[]>();
    const accountIds = accounts.map((a) => a._id);

    // Latest balance snapshot per account up to and including the target month.
    const latestSnapshots = await PortfolioEntry.aggregate<{
      _id: unknown;
      balance: number;
      month: string;
    }>([
      {
        $match: {
          accountId: { $in: accountIds },
          type: "balance_snapshot",
          month: { $lte: month },
        },
      },
      { $sort: { month: -1, date: -1 } },
      {
        $group: {
          _id: "$accountId",
          balance: { $first: "$amount" },
          month: { $first: "$month" },
        },
      },
    ]);
    const snapshotByAccount = new Map(
      latestSnapshots.map((s) => [String(s._id), s.balance])
    );

    // Contribution-style totals per account for the requested month.
    const monthAggregates = await PortfolioEntry.aggregate<{
      _id: { accountId: unknown; type: EntryType };
      total: number;
    }>([
      {
        $match: {
          accountId: { $in: accountIds },
          month,
          type: {
            $in: ["contribution", "bonus_contribution", "employer_match"],
          },
        },
      },
      {
        $group: {
          _id: { accountId: "$accountId", type: "$type" },
          total: { $sum: "$amount" },
        },
      },
    ]);

    const monthContribByAccount = new Map<string, number>();
    const monthEmployerByAccount = new Map<string, number>();
    for (const row of monthAggregates) {
      const aid = String(row._id.accountId);
      if (row._id.type === "employer_match") {
        monthEmployerByAccount.set(
          aid,
          (monthEmployerByAccount.get(aid) || 0) + row.total
        );
      } else {
        // contribution + bonus_contribution
        monthContribByAccount.set(
          aid,
          (monthContribByAccount.get(aid) || 0) + row.total
        );
      }
    }

    // YTD contributions per account up to requested month.
    const ytdAggregates = await PortfolioEntry.aggregate<{
      _id: unknown;
      total: number;
    }>([
      {
        $match: {
          accountId: { $in: accountIds },
          month: { $gte: yearStart, $lte: month },
          type: { $in: ["contribution", "bonus_contribution"] },
        },
      },
      {
        $group: {
          _id: "$accountId",
          total: { $sum: "$amount" },
        },
      },
    ]);
    const ytdByAccount = new Map(
      ytdAggregates.map((r) => [String(r._id), r.total])
    );

    // Build per-account summary, with GIC fallback to stored principal.
    type AccountSummaryItem = {
      account: PortfolioAccountLean & {
        projectedValue?: number;
        daysUntilMaturity?: number;
      };
      latestBalance: number;
      monthContributions: number;
      monthEmployerMatch: number;
      ytdContributions: number;
    };

    const now = Date.now();
    const gicsMaturityAlerts: Array<
      PortfolioAccountLean & {
        projectedValue: number;
        daysUntilMaturity: number;
      }
    > = [];

    const items: AccountSummaryItem[] = accounts.map((account) => {
      const aid = String(account._id);
      let latestBalance = snapshotByAccount.get(aid) ?? 0;
      let enriched = account as AccountSummaryItem["account"];

      if (account.type === "gic" && account.gic) {
        const { principal, interestRate, termMonths, maturityDate } = account.gic;
        const projectedValue =
          principal * Math.pow(1 + interestRate / 100, termMonths / 12);
        const daysUntilMaturity = Math.ceil(
          (new Date(maturityDate).getTime() - now) / MS_PER_DAY
        );
        enriched = {
          ...account,
          projectedValue: Math.round(projectedValue * 100) / 100,
          daysUntilMaturity,
        };
        // For GICs, "balance" is the locked-in principal (no snapshots needed).
        latestBalance = principal;

        if (
          daysUntilMaturity >= 0 &&
          daysUntilMaturity <= MATURITY_ALERT_DAYS &&
          account.gic.status === "active"
        ) {
          gicsMaturityAlerts.push({
            ...account,
            projectedValue: Math.round(projectedValue * 100) / 100,
            daysUntilMaturity,
          });
        }
      }

      return {
        account: enriched,
        latestBalance,
        monthContributions: monthContribByAccount.get(aid) || 0,
        monthEmployerMatch: monthEmployerByAccount.get(aid) || 0,
        ytdContributions: ytdByAccount.get(aid) || 0,
      };
    });

    // Grand totals + owner breakdown
    type OwnerBucket = {
      investments: number;
      gics: number;
      savings: number;
      total: number;
    };
    const emptyBucket = (): OwnerBucket => ({
      investments: 0,
      gics: 0,
      savings: 0,
      total: 0,
    });
    const byOwner: Record<PortfolioOwner, OwnerBucket> = {
      Dishant: emptyBucket(),
      Jhanvi: emptyBucket(),
    };

    let investmentTotal = 0;
    let gicTotal = 0;
    let savingsTotal = 0;

    for (const item of items) {
      const owner = item.account.owner;
      const bucket = byOwner[owner];
      if (item.account.type === "registered") {
        investmentTotal += item.latestBalance;
        if (bucket) bucket.investments += item.latestBalance;
      } else if (item.account.type === "gic") {
        gicTotal += item.latestBalance;
        if (bucket) bucket.gics += item.latestBalance;
      } else if (item.account.type === "savings") {
        savingsTotal += item.latestBalance;
        if (bucket) bucket.savings += item.latestBalance;
      }
    }

    (Object.keys(byOwner) as PortfolioOwner[]).forEach((o) => {
      const b = byOwner[o];
      b.total = b.investments + b.gics + b.savings;
    });

    const totalSavings = investmentTotal + gicTotal + savingsTotal;

    gicsMaturityAlerts.sort(
      (a, b) => a.daysUntilMaturity - b.daysUntilMaturity
    );

    return success({
      month,
      accounts: items,
      investmentTotal,
      gicTotal,
      savingsTotal,
      totalSavings,
      gicsMaturityAlerts,
      byOwner,
    });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to get portfolio summary"
    );
  }
}
