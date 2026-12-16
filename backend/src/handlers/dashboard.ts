import { APIGatewayProxyEventV2 } from "aws-lambda";
import { Types } from "mongoose";
import { dbConnect } from "../utils/dbConnect";
import { success, error } from "../utils/response";
import { Income } from "../models/Income";
import { Expense } from "../models/Expense";
import { Budget } from "../models/Budget";
import { MonthlyBudget } from "../models/MonthlyBudget";
import { Goal } from "../models/Goal";
import { PortfolioAccount } from "../models/PortfolioAccount";
import { PortfolioEntry } from "../models/PortfolioEntry";
import { Category } from "../models/Category";
import "../models/PaymentAccount"; // Register schema for any populate()
import { periodOf } from "../utils/budgetPeriods";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getNMonthsAgo(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 - n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthName(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-CA", {
    month: "long",
    year: "numeric",
  });
}

/** Whole-dollar CAD string for narrative/log text (no frontend helper import). */
function money(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(amount)).toLocaleString("en-CA")}`;
}

function gradeFor(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "F";
}

function savingsRateOf(income: number, expenses: number): number {
  return income > 0 ? ((income - expenses) / income) * 100 : 0;
}

// Aggregate result shapes -----------------------------------------------------

interface MonthTotalRow {
  _id: string;
  total: number;
}
interface CategoryTotalRow {
  _id: Types.ObjectId | null;
  total: number;
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function getSummary(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const month = event.queryStringParameters?.month;
    if (!month) return error("month query param required", 400);

    const prevMonth = getNMonthsAgo(month, 1);
    // 6-month window, oldest -> newest, current month last.
    const months6: string[] = [];
    for (let i = 5; i >= 0; i--) months6.push(getNMonthsAgo(month, i));
    const months3 = months6.slice(3); // [m-2, m-1, m]
    const threeMonthsAgo = getNMonthsAgo(month, 3);

    // Year-to-date window: Jan of the selected year -> selected month.
    const year = month.slice(0, 4); // e.g. "2026"
    const ytdMonths: string[] = [];
    for (let m = 1; m <= parseInt(month.slice(5, 7), 10); m++) {
      ytdMonths.push(`${year}-${String(m).padStart(2, "0")}`);
    }

    const [
      categories,
      budgets,
      monthlyBudget,
      goals,
      accounts,
      allSnapshots,
      incomeCurrent,
      incomeByMonth,
      expenseCurrentByCat,
      expensePrevByCat,
      expense3moByCat,
      expenseByMonth,
      ytdIncomeAgg,
      ytdExpenseAgg,
      ytdExpenseByCat,
    ] = await Promise.all([
      Category.find().lean(),
      Budget.find({ isActive: true }).lean(),
      MonthlyBudget.findOne({ singleton: "primary" }).lean(),
      Goal.find({ status: "active" }).lean(),
      PortfolioAccount.find({ isActive: true }).lean(),
      PortfolioEntry.find({ type: "balance_snapshot" }).lean(),
      Income.find({ month }).lean(),
      Income.aggregate<MonthTotalRow>([
        { $match: { month: { $in: months6 } } },
        { $group: { _id: "$month", total: { $sum: "$amount" } } },
      ]),
      Expense.aggregate<CategoryTotalRow>([
        { $match: { month } },
        { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
      ]),
      Expense.aggregate<CategoryTotalRow>([
        { $match: { month: prevMonth } },
        { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
      ]),
      Expense.aggregate<CategoryTotalRow>([
        { $match: { month: { $in: months3 } } },
        { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
      ]),
      Expense.aggregate<MonthTotalRow>([
        { $match: { month: { $in: months6 } } },
        { $group: { _id: "$month", total: { $sum: "$amount" } } },
      ]),
      Income.aggregate<MonthTotalRow>([
        { $match: { month: { $in: ytdMonths } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Expense.aggregate<MonthTotalRow>([
        { $match: { month: { $in: ytdMonths } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      // Year-to-date per category, for yearly budgets (FFD-54).
      Expense.aggregate<CategoryTotalRow>([
        { $match: { month: { $in: ytdMonths } } },
        { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
      ]),
    ]);

    // --- Lookup maps ---------------------------------------------------------
    const categoryMap = new Map(
      categories.map((c) => [
        String(c._id),
        {
          name: c.name,
          emoji: c.emoji,
          color: c.color,
          expenseType: c.expenseType ?? "need",
        },
      ])
    );
    // Monthly budgets compare one month's spending with the limit; yearly budgets (FFD-54, e.g. a
    // trip) compare the year so far, and their spending stays out of the monthly cap.
    const budgetMap = new Map(
      budgets
        .filter((b) => periodOf(b) === "monthly")
        .map((b) => [String(b.categoryId), b.budgetAmount])
    );
    const yearlyBudgetMap = new Map(
      budgets
        .filter((b) => periodOf(b) === "yearly")
        .map((b) => [String(b.categoryId), b.budgetAmount])
    );
    const ytdCatMap = new Map(ytdExpenseByCat.map((r) => [String(r._id), r.total]));

    const incomeByMonthMap = new Map(incomeByMonth.map((r) => [r._id, r.total]));
    const expenseByMonthMap = new Map(
      expenseByMonth.map((r) => [r._id, r.total])
    );
    const curCatMap = new Map(
      expenseCurrentByCat.map((r) => [String(r._id), r.total])
    );
    const prevCatMap = new Map(
      expensePrevByCat.map((r) => [String(r._id), r.total])
    );
    /** A month's spending minus yearly-budget categories: what the monthly cap measures. */
    const capSpending = (total: number, byCat: Map<string, number>) => {
      let yearlySpend = 0;
      for (const catId of yearlyBudgetMap.keys()) yearlySpend += byCat.get(catId) ?? 0;
      return total - yearlySpend;
    };
    const threeMoCatMap = new Map(
      expense3moByCat.map((r) => [String(r._id), r.total])
    );

    // --- Net worth (latest balance snapshot per active account) --------------
    const activeAccountIds = new Set(accounts.map((a) => String(a._id)));

    // GIC accounts never have balance_snapshot entries — their value is the principal.
    const gicPrincipalMap = new Map(
      accounts
        .filter((a) => a.type === "gic" && a.gic)
        .map((a) => [String(a._id), a.gic!.principal])
    );

    const snapshotsByAccount = new Map<string, typeof allSnapshots>();
    for (const s of allSnapshots) {
      const key = String(s.accountId);
      if (!activeAccountIds.has(key)) continue;
      const arr = snapshotsByAccount.get(key);
      if (arr) arr.push(s);
      else snapshotsByAccount.set(key, [s]);
    }
    // Sort each account's snapshots newest-first (by month then date).
    for (const arr of snapshotsByAccount.values()) {
      arr.sort((a, b) => {
        if (a.month !== b.month) return a.month < b.month ? 1 : -1;
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      });
    }

    /** Latest snapshot balance for one account at or before `cutoff` month.
     *  GIC accounts fall back to their stored principal. */
    const accountBalanceAt = (accountId: string, cutoff: string): number => {
      const arr = snapshotsByAccount.get(accountId);
      if (arr) {
        const hit = arr.find((s) => s.month <= cutoff);
        if (hit) return hit.amount;
      }
      return gicPrincipalMap.get(accountId) ?? 0;
    };
    const netWorthAt = (cutoff: string): number => {
      let total = 0;
      for (const id of activeAccountIds) total += accountBalanceAt(id, cutoff);
      return total;
    };

    const netWorth = netWorthAt(month);
    const prevNetWorth = netWorthAt(prevMonth);
    const threeMonthAgoNetWorth = netWorthAt(threeMonthsAgo);

    // --- Core current-month KPIs --------------------------------------------
    const totalIncome = incomeCurrent.reduce((s, i) => s + i.amount, 0);
    const totalExpenses = expenseCurrentByCat.reduce((s, e) => s + e.total, 0);
    const cashFlow = totalIncome - totalExpenses;
    const savingsRate = savingsRateOf(totalIncome, totalExpenses);

    // --- Year-to-date KPIs ---------------------------------------------------
    const ytdIncome = ytdIncomeAgg[0]?.total ?? 0;
    const ytdExpenses = ytdExpenseAgg[0]?.total ?? 0;
    const ytdCashFlow = ytdIncome - ytdExpenses;
    const ytdSavingsRate = ytdIncome > 0 ? (ytdCashFlow / ytdIncome) * 100 : 0;
    // Net worth at end of selected month is already computed as `netWorth`.

    // Budget adherence: total actual expenses vs the household monthly cap (MonthlyBudget).
    // Falls back to summing per-category limits if no cap is set.
    const householdCap = monthlyBudget?.totalBudget ?? 0;
    let categoryBudgetSum = 0;
    let totalActual = 0;
    for (const [catId, amount] of budgetMap) {
      categoryBudgetSum += amount;
      totalActual += curCatMap.get(catId) ?? 0;
    }
    // Prefer the explicit household cap; fall back to category sum if cap is unset.
    const totalBudgeted = householdCap > 0 ? householdCap : categoryBudgetSum;
    const budgetAdherence =
      totalBudgeted > 0 ? (capSpending(totalExpenses, curCatMap) / totalBudgeted) * 100 : 100;

    // --- Previous-month KPIs -------------------------------------------------
    const prevTotalIncome = incomeByMonthMap.get(prevMonth) ?? 0;
    const prevTotalExpenses = expenseByMonthMap.get(prevMonth) ?? 0;
    const prevCashFlow = prevTotalIncome - prevTotalExpenses;
    const prevSavingsRate = savingsRateOf(prevTotalIncome, prevTotalExpenses);
    const prevBudgetAdherence =
      totalBudgeted > 0 ? (capSpending(prevTotalExpenses, prevCatMap) / totalBudgeted) * 100 : 100;

    // --- Three-month averages (current + 2 prior) ----------------------------
    const avg = (nums: number[]) =>
      nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : 0;
    const m3Income = months3.map((m) => incomeByMonthMap.get(m) ?? 0);
    const m3Expenses = months3.map((m) => expenseByMonthMap.get(m) ?? 0);
    const threeMonthAvg = {
      totalIncome: avg(m3Income),
      totalExpenses: avg(m3Expenses),
      cashFlow: avg(m3Income.map((v, i) => v - m3Expenses[i])),
      savingsRate: avg(m3Income.map((v, i) => savingsRateOf(v, m3Expenses[i]))),
    };

    // --- Needs / Wants / Savings split --------------------------------------
    let needsAmount = 0;
    let wantsAmount = 0;
    let savingsInvestmentAmount = 0;
    for (const [catId, actual] of curCatMap) {
      const type = categoryMap.get(catId)?.expenseType ?? "need";
      if (type === "want") wantsAmount += actual;
      else needsAmount += actual;
    }
    const pctOfIncome = (n: number) => (totalIncome > 0 ? (n / totalIncome) * 100 : 0);
    const needsPct = pctOfIncome(needsAmount);
    const wantsPct = pctOfIncome(wantsAmount);
    const savingsPct = pctOfIncome(savingsInvestmentAmount);

    // --- Expense breakdown ---------------------------------------------------
    const expenseBreakdown = Array.from(curCatMap.entries())
      .filter(([, actual]) => actual > 0)
      .map(([catId, actual]) => {
        const cat = categoryMap.get(catId);
        const yearlyLimit = yearlyBudgetMap.get(catId);
        const budgeted = yearlyLimit ?? budgetMap.get(catId) ?? 0;
        // Yearly: judged on the year so far, not this month's share.
        const measured = yearlyLimit !== undefined ? ytdCatMap.get(catId) ?? 0 : actual;
        return {
          categoryId: catId,
          categoryName: cat?.name ?? "Uncategorized",
          emoji: cat?.emoji ?? "📦",
          color: cat?.color ?? "#64748b",
          expenseType: cat?.expenseType ?? "need",
          actual,
          budgeted,
          budgetPeriod: yearlyLimit !== undefined ? ("yearly" as const) : ("monthly" as const),
          variance: measured - budgeted,
          overspent: budgeted > 0 && measured > budgeted,
        };
      })
      .sort((a, b) => b.actual - a.actual);

    // --- Overspending flags (categories that have a budget) ------------------
    const overspendingFlags = [] as Array<{
      categoryName: string;
      emoji: string;
      actual: number;
      budgeted: number;
      budgetPeriod: "monthly" | "yearly";
      triggers: string[];
      severity: "flag" | "warning" | "alert";
    }>;
    const flagged: Array<[string, number, "monthly" | "yearly"]> = [
      ...Array.from(budgetMap, ([catId, b]) => [catId, b, "monthly"] as [string, number, "monthly"]),
      ...Array.from(yearlyBudgetMap, ([catId, b]) => [catId, b, "yearly"] as [string, number, "yearly"]),
    ];
    for (const [catId, budgeted, period] of flagged) {
      // Yearly: the year so far against the yearly limit.
      const actual = period === "yearly" ? ytdCatMap.get(catId) ?? 0 : curCatMap.get(catId) ?? 0;
      const cat = categoryMap.get(catId);
      const type = cat?.expenseType ?? "need";
      const triggers: string[] = [];

      if (actual > budgeted) triggers.push("budget");
      if (
        (type === "want" && wantsPct > 30) ||
        (type === "need" && needsPct > 50)
      )
        triggers.push("50_30_20");
      // Month-over-month trend means nothing for one-off yearly spending (a trip).
      const threeMoAvgForCat = (threeMoCatMap.get(catId) ?? 0) / 3;
      if (period === "monthly" && threeMoAvgForCat > 0 && actual > 1.15 * threeMoAvgForCat)
        triggers.push("trend");

      if (triggers.length === 0) continue;
      const severity =
        triggers.length >= 3 ? "alert" : triggers.length === 2 ? "warning" : "flag";
      overspendingFlags.push({
        categoryName: cat?.name ?? "Uncategorized",
        emoji: cat?.emoji ?? "📦",
        actual,
        budgeted,
        budgetPeriod: period,
        triggers,
        severity,
      });
    }
    overspendingFlags.sort((a, b) => b.triggers.length - a.triggers.length);

    // --- Goals summary -------------------------------------------------------
    const now = Date.now();
    const goalsSummary = goals.map((g) => {
      const progress =
        g.targetAmount > 0
          ? Math.min(100, (g.savedAmount / g.targetAmount) * 100)
          : 0;
      const remaining = Math.max(0, g.targetAmount - g.savedAmount);

      let requiredMonthlyPace = 0;
      let onTrack = progress >= 100;
      const targetTime = g.targetDate ? new Date(g.targetDate).getTime() : null;

      if (targetTime) {
        const monthsRemaining = Math.max(
          1,
          Math.ceil((targetTime - now) / (1000 * 60 * 60 * 24 * 30))
        );
        requiredMonthlyPace = remaining / monthsRemaining;
        if (!onTrack) {
          const created = g.createdAt ? new Date(g.createdAt).getTime() : now;
          if (now >= targetTime) {
            onTrack = progress >= 100;
          } else {
            const span = targetTime - created;
            const expected =
              span > 0 ? Math.min(1, Math.max(0, (now - created) / span)) : 0;
            onTrack = progress / 100 >= expected;
          }
        }
      } else {
        // No deadline: on track as long as there is forward progress.
        onTrack = progress > 0;
      }

      return {
        _id: String(g._id),
        name: g.name,
        emoji: g.emoji,
        color: g.color,
        targetAmount: g.targetAmount,
        savedAmount: g.savedAmount,
        targetDate: g.targetDate ? new Date(g.targetDate).toISOString() : null,
        progress,
        requiredMonthlyPace,
        onTrack,
      };
    });

    // --- Health score --------------------------------------------------------
    const savingsScore = Math.max(0, Math.min(100, (savingsRate / 20) * 100));

    let budgetScore = 75;
    if (totalBudgeted > 0) {
      const overPct = Math.max(
        0,
        ((totalActual - totalBudgeted) / totalBudgeted) * 100
      );
      budgetScore = Math.max(0, 100 - overPct);
    }

    let goalsScore = 75;
    if (goalsSummary.length > 0) {
      goalsScore =
        goalsSummary.reduce(
          (s, g) => s + (g.onTrack ? 100 : Math.max(0, (g.progress / 100) * 80)),
          0
        ) / goalsSummary.length;
    }

    let networthScore = 100;
    if (threeMonthAgoNetWorth > 0 && netWorth < threeMonthAgoNetWorth) {
      const decline = threeMonthAgoNetWorth - netWorth;
      networthScore = Math.max(0, 100 - (decline / threeMonthAgoNetWorth) * 200);
    }

    const weights = { savings: 0.3, budget: 0.25, goals: 0.25, networth: 0.2 };
    const overall = Math.round(
      savingsScore * weights.savings +
        budgetScore * weights.budget +
        goalsScore * weights.goals +
        networthScore * weights.networth
    );

    const healthScore = {
      overall,
      grade: gradeFor(overall),
      savings: Math.round(savingsScore),
      budget: Math.round(budgetScore),
      goals: Math.round(goalsScore),
      networth: Math.round(networthScore),
      weights,
    };

    // --- Investment accounts -------------------------------------------------
    const investmentAccounts = accounts
      .map((a) => ({
        accountId: String(a._id),
        name: a.name,
        type: a.type,
        owner: a.owner,
        latestBalance: accountBalanceAt(String(a._id), month),
      }))
      .sort((a, b) => b.latestBalance - a.latestBalance);

    // --- Income sources (grouped by source + owner) --------------------------
    const incomeSourceMap = new Map<
      string,
      { source: string; owner: string; amount: number }
    >();
    for (const inc of incomeCurrent) {
      const source = inc.source?.trim() || inc.type || "Other";
      const key = `${source}::${inc.owner}`;
      const existing = incomeSourceMap.get(key);
      if (existing) existing.amount += inc.amount;
      else incomeSourceMap.set(key, { source, owner: inc.owner, amount: inc.amount });
    }
    const incomeSources = Array.from(incomeSourceMap.values()).sort(
      (a, b) => b.amount - a.amount
    );

    // --- Trend data (last 6 months) -----------------------------------------
    const trendIncome = months6.map((m) => incomeByMonthMap.get(m) ?? 0);
    const trendExpenses = months6.map((m) => expenseByMonthMap.get(m) ?? 0);
    const trendData = {
      months: months6,
      income: trendIncome,
      expenses: trendExpenses,
      savingsRate: months6.map((_, i) =>
        savingsRateOf(trendIncome[i], trendExpenses[i])
      ),
      netWorth: months6.map((m) => netWorthAt(m)),
    };

    // --- Narrative -----------------------------------------------------------
    const budgetStatus =
      cashFlow < 0
        ? "spending exceeded income"
        : budgetAdherence > 100
        ? `${Math.round(budgetAdherence - 100)}% over budget`
        : "under budget";
    const savingsEmoji =
      savingsRate >= 20 ? "🚀" : savingsRate >= 10 ? "📈" : "⚠️";
    const narrative = `${monthName(month)} at a glance — ${money(
      cashFlow
    )} cash flow, ${savingsRate.toFixed(0)}% savings rate, ${budgetStatus} ${savingsEmoji}`;

    return success({
      month,
      narrative,
      kpis: {
        totalIncome,
        totalExpenses,
        cashFlow,
        savingsRate,
        netWorth,
        budgetAdherence,
        prev: {
          totalIncome: prevTotalIncome,
          totalExpenses: prevTotalExpenses,
          cashFlow: prevCashFlow,
          savingsRate: prevSavingsRate,
          netWorth: prevNetWorth,
          budgetAdherence: prevBudgetAdherence,
        },
        threeMonthAvg,
      },
      healthScore,
      needsWantsSplit: {
        needsAmount,
        wantsAmount,
        savingsInvestmentAmount,
        needsPct,
        wantsPct,
        savingsPct,
        targets: { needs: 50, wants: 30, savings: 20 },
      },
      expenseBreakdown,
      overspendingFlags,
      goalsSummary,
      investmentAccounts,
      incomeSources,
      trendData,
      ytd: {
        totalIncome: ytdIncome,
        totalExpenses: ytdExpenses,
        cashFlow: ytdCashFlow,
        savingsRate: ytdSavingsRate,
        netWorth, // same as current month's net worth
        months: ytdMonths,
      },
    });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to get dashboard summary"
    );
  }
}

// ---------------------------------------------------------------------------
// "This month vs your best month" — unbounded, all-time comparison
// ---------------------------------------------------------------------------

export interface BestMonthResult {
  current: { month: string; cashFlow: number } | null;
  best: { month: string; cashFlow: number } | null;
}

/**
 * Compares the requested month's cash flow (income - expenses) to the best
 * (highest cash flow) month in the entire history, excluding the requested
 * month itself. Unbounded — no 36-month cap like getTrend/getOverspend,
 * since "best ever" needs the whole history.
 *
 * Deliberately uses the SAME inclusion rule as getSummary's kpis.cashFlow
 * (all Expense docs, no excludeFromTotals filtering) rather than a stricter
 * one — the two numbers need to be directly comparable, and kpis.cashFlow
 * itself doesn't exclude those categories (see totalExpenses in getSummary
 * above), so introducing a different definition here would make "this
 * month" and "your best month" silently incomparable.
 */
export async function getBestMonth(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const month = event.queryStringParameters?.month;
    if (!month) return error("month query param required", 400);

    const [incomeByMonth, expenseByMonth] = await Promise.all([
      Income.aggregate<MonthTotalRow>([
        { $group: { _id: "$month", total: { $sum: "$amount" } } },
      ]),
      Expense.aggregate<MonthTotalRow>([
        { $group: { _id: "$month", total: { $sum: "$amount" } } },
      ]),
    ]);

    const incomeMap = new Map(incomeByMonth.map((r) => [r._id, r.total]));
    const expenseMap = new Map(expenseByMonth.map((r) => [r._id, r.total]));
    const allMonths = new Set([...incomeMap.keys(), ...expenseMap.keys()]);

    const cashFlowByMonth = new Map<string, number>();
    for (const m of allMonths) {
      cashFlowByMonth.set(m, (incomeMap.get(m) ?? 0) - (expenseMap.get(m) ?? 0));
    }

    const current = cashFlowByMonth.has(month)
      ? { month, cashFlow: cashFlowByMonth.get(month)! }
      : null;

    let best: { month: string; cashFlow: number } | null = null;
    for (const [m, cashFlow] of cashFlowByMonth) {
      if (m === month) continue;
      if (!best || cashFlow > best.cashFlow) best = { month: m, cashFlow };
    }

    const result: BestMonthResult = { current, best };
    return success(result);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get best month");
  }
}
