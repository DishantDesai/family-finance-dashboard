import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error } from "../utils/response";
import { Income } from "../models/Income";
import { Expense } from "../models/Expense";
import "../models/Category"; // Register Category schema for .populate()
import { Investment } from "../models/Investment";
import { Goal } from "../models/Goal";
import { MonthlyBudget } from "../models/MonthlyBudget";

function getPrevMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function getSummary(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const month = event.queryStringParameters?.month;
    if (!month) return error("month query param required", 400);
    const prevMonth = getPrevMonth(month);

    const [
      incomeList,
      expenseTotals,
      investments,
      goals,
      monthlyBudget,
      prevIncome,
      prevExpenses,
      recentExpenses,
      recentIncome,
      monthlyHistory,
    ] = await Promise.all([
      Income.find({ month }).lean(),
      Expense.aggregate([
        { $match: { month } },
        {
          $group: {
            _id: "$categoryId",
            total: { $sum: "$amount" },
          },
        },
        {
          $lookup: {
            from: "categories",
            localField: "_id",
            foreignField: "_id",
            as: "category",
          },
        },
        { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      ]),
      Investment.aggregate([
        { $sort: { month: -1 } },
        { $group: { _id: "$accountType", latest: { $first: "$$ROOT" } } },
        { $replaceRoot: { newRoot: "$latest" } },
      ]),
      Goal.find({ status: "active" }).lean(),
      MonthlyBudget.findOne({ singleton: "primary" }).lean(),
      Income.aggregate([
        { $match: { month: prevMonth } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Expense.aggregate([
        { $match: { month: prevMonth } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Expense.find({ month })
        .populate("categoryId", "name emoji color")
        .sort({ date: -1 })
        .limit(5)
        .lean(),
      Income.find({ month }).sort({ date: -1 }).limit(5).lean(),
      // Last 6 months income vs expense
      (async () => {
        const months: string[] = [];
        let cur = month;
        for (let i = 0; i < 6; i++) {
          months.push(cur);
          cur = getPrevMonth(cur);
        }
        months.reverse();

        const [inc, exp] = await Promise.all([
          Income.aggregate([
            { $match: { month: { $in: months } } },
            { $group: { _id: { month: "$month", owner: "$owner" }, total: { $sum: "$amount" } } },
          ]),
          Expense.aggregate([
            { $match: { month: { $in: months } } },
            { $group: { _id: "$month", total: { $sum: "$amount" } } },
          ]),
        ]);

        return { months, income: inc, expenses: exp };
      })(),
    ]);

    const totalIncome = incomeList.reduce((s, i) => s + i.amount, 0);
    const totalExpenses = expenseTotals.reduce((s, e) => s + e.total, 0);
    const totalInvestments = investments.reduce((s, inv) => s + inv.balance, 0);
    const surplus = totalIncome - totalExpenses;
    const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;

    const prevTotalIncome = prevIncome[0]?.total ?? 0;
    const prevTotalExpenses = prevExpenses[0]?.total ?? 0;

    return success({
      month,
      kpis: {
        totalIncome,
        totalExpenses,
        totalInvestments,
        surplus,
        savingsRate,
        prevTotalIncome,
        prevTotalExpenses,
      },
      monthlyBudget,
      expensesByCategory: expenseTotals,
      goals,
      investments,
      recentTransactions: {
        expenses: recentExpenses,
        income: recentIncome,
      },
      chartHistory: monthlyHistory,
    });
  } catch (err) {
    return error(err instanceof Error ? err.message : "Failed to get dashboard summary");
  }
}
