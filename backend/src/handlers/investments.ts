import { dbConnect } from "../utils/dbConnect";
import { success, error } from "../utils/response";
import { PortfolioAccount } from "../models/PortfolioAccount";
import { PortfolioEntry } from "../models/PortfolioEntry";

/**
 * Thin compatibility shim that exposes /investments/summary so the dashboard
 * and any legacy callers keep working while the data layer migrates to the
 * PortfolioAccount + PortfolioEntry models.
 *
 * Returns:
 *   accounts: [{ accountType, balance, month }] — one entry per registered/savings
 *             account, plus GICs (using principal as balance).
 *   totalPortfolio: sum of all latest balances (registered + GIC principal + savings)
 *   history: [{ _id: YYYY-MM, total }] — month-by-month sum of latest balance
 *            snapshots, accumulating GIC principal once it is created.
 */
export async function getSummary() {
  try {
    await dbConnect();

    const accounts = await PortfolioAccount.find({ isActive: true }).lean();

    // Latest balance snapshot per account (all-time).
    const latestSnapshots = await PortfolioEntry.aggregate<{
      _id: unknown;
      balance: number;
      month: string;
    }>([
      { $match: { type: "balance_snapshot" } },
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
      latestSnapshots.map((s) => [String(s._id), s])
    );

    const accountSummaries = accounts.map((acc) => {
      const aid = String(acc._id);
      const snap = snapshotByAccount.get(aid);
      const balance =
        acc.type === "gic" && acc.gic ? acc.gic.principal : snap?.balance ?? 0;
      return {
        _id: acc._id,
        accountId: aid,
        accountType: acc.accountSubtype || acc.type,
        name: acc.name,
        owner: acc.owner,
        balance,
        month: snap?.month || "",
      };
    });

    const totalPortfolio = accountSummaries.reduce(
      (sum, a) => sum + (a.balance || 0),
      0
    );

    // Historical totals — sum of balance snapshots per month.
    const monthHistory = await PortfolioEntry.aggregate<{
      _id: string;
      total: number;
    }>([
      { $match: { type: "balance_snapshot" } },
      {
        $group: {
          _id: "$month",
          total: { $sum: "$amount" },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return success({
      accounts: accountSummaries,
      totalPortfolio,
      history: monthHistory,
    });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to get investment summary"
    );
  }
}
