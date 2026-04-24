import { APIGatewayProxyEventV2 } from "aws-lambda";
import Anthropic from "@anthropic-ai/sdk";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import { AIInsightCache } from "../models/AIInsightCache";
import { Income } from "../models/Income";
import { Expense } from "../models/Expense";
import { Investment } from "../models/Investment";
import { Goal } from "../models/Goal";
import { MonthlyBudget } from "../models/MonthlyBudget";
import "../models/Category"; // Register Category schema for .populate()
import { Budget } from "../models/Budget";
import { buildInsightPrompt } from "../utils/aiPrompt";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function getPrevMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthsUntil(targetDate?: Date): number {
  if (!targetDate) return 12;
  const now = new Date();
  return Math.max(
    1,
    (targetDate.getFullYear() - now.getFullYear()) * 12 +
      (targetDate.getMonth() - now.getMonth())
  );
}

export async function generate(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { month } = parseBody<{ month: string }>(event);
    if (!month) return error("month is required", 400);

    const prevMonth = getPrevMonth(month);

    const [incomeList, expenseTotals, investments, goals, monthlyBudget, budgets, prevInc, prevExp] =
      await Promise.all([
        Income.find({ month }).lean(),
        Expense.aggregate([
          { $match: { month } },
          { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
          {
            $lookup: {
              from: "categories",
              localField: "_id",
              foreignField: "_id",
              as: "cat",
            },
          },
          { $unwind: { path: "$cat", preserveNullAndEmptyArrays: true } },
        ]),
        Investment.aggregate([
          { $sort: { month: -1 } },
          { $group: { _id: "$accountType", latest: { $first: "$$ROOT" } } },
          { $replaceRoot: { newRoot: "$latest" } },
        ]),
        Goal.find({ status: "active" }).lean(),
        MonthlyBudget.findOne({ month }).lean(),
        Budget.find({ month }).populate("categoryId", "name").lean(),
        Income.aggregate([
          { $match: { month: prevMonth } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
        Expense.aggregate([
          { $match: { month: prevMonth } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]),
      ]);

    const budgetMap = new Map(
      budgets.map((b) => [(b.categoryId as unknown as { name: string }).name, b.budgetAmount])
    );

    const familySupportAmt = expenseTotals.find(
      (e) => e.cat?.name === "Family Support"
    )?.total ?? 0;

    const ctx = {
      month,
      income: {
        dishant: incomeList.filter((i) => i.owner === "Dishant").reduce((s, i) => s + i.amount, 0),
        jhanvi: incomeList.filter((i) => i.owner === "Jhanvi").reduce((s, i) => s + i.amount, 0),
        dividend: incomeList.filter((i) => i.type === "dividend").reduce((s, i) => s + i.amount, 0),
        bonus: incomeList.filter((i) => i.type === "bonus").reduce((s, i) => s + i.amount, 0),
        total: incomeList.reduce((s, i) => s + i.amount, 0),
      },
      expenses: {
        total: expenseTotals.reduce((s, e) => s + e.total, 0),
        familySupport: familySupportAmt,
        byCategory: expenseTotals.map((e) => ({
          category: e.cat?.name ?? "Unknown",
          amount: e.total,
          budget: budgetMap.get(e.cat?.name ?? "") ?? undefined,
        })),
      },
      monthlyBudget: monthlyBudget?.totalBudget,
      investments: investments.map((inv) => ({
        accountType: inv.accountType,
        balance: inv.balance,
        contribution: inv.contribution,
      })),
      goals: goals.map((g) => ({
        name: g.name,
        targetAmount: g.targetAmount,
        savedAmount: g.savedAmount,
        progressPct: (g.savedAmount / g.targetAmount) * 100,
        requiredMonthly: (g.targetAmount - g.savedAmount) / monthsUntil(g.targetDate),
        priority: g.priority,
      })),
      surplus:
        incomeList.reduce((s, i) => s + i.amount, 0) -
        expenseTotals.reduce((s, e) => s + e.total, 0),
      previousMonth:
        prevInc[0] || prevExp[0]
          ? {
              income: prevInc[0]?.total ?? 0,
              expenses: prevExp[0]?.total ?? 0,
              surplus: (prevInc[0]?.total ?? 0) - (prevExp[0]?.total ?? 0),
            }
          : undefined,
    };

    const prompt = buildInsightPrompt(ctx);

    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });

    const responseText =
      response.content[0].type === "text" ? response.content[0].text : "";

    await AIInsightCache.findOneAndUpdate(
      { month },
      {
        prompt,
        response: responseText,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        generatedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    return success({
      month,
      response: responseText,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to generate AI insight");
  }
}

export async function getHistory() {
  try {
    await dbConnect();
    const history = await AIInsightCache.find()
      .select("month generatedAt inputTokens outputTokens")
      .sort({ month: -1 })
      .lean();
    return success(history);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get insight history");
  }
}

export async function getByMonth(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const month = event.pathParameters?.month;
    if (!month) return error("month path param required", 400);
    const insight = await AIInsightCache.findOne({ month }).lean();
    if (!insight) return error("No insight found for this month", 404);
    return success(insight);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get insight");
  }
}
