interface MonthlyContext {
  month: string;
  income: {
    dishant: number;
    jhanvi: number;
    dividend: number;
    bonus: number;
    total: number;
  };
  expenses: {
    total: number;
    byCategory: Array<{ category: string; amount: number; budget?: number }>;
    familySupport: number;
  };
  monthlyBudget?: number;
  investments: Array<{
    accountType: string;
    balance: number;
    contribution: number;
  }>;
  goals: Array<{
    name: string;
    targetAmount: number;
    savedAmount: number;
    progressPct: number;
    requiredMonthly: number;
    priority: string;
  }>;
  surplus: number;
  previousMonth?: {
    income: number;
    expenses: number;
    surplus: number;
  };
}

export function buildInsightPrompt(ctx: MonthlyContext): string {
  const budgetLine = ctx.monthlyBudget
    ? `Monthly budget: $${ctx.monthlyBudget.toFixed(2)} CAD (excluding Family Support)\nActual spending (excl. Family Support): $${(ctx.expenses.total - ctx.expenses.familySupport).toFixed(2)} CAD\nBudget utilization: ${(((ctx.expenses.total - ctx.expenses.familySupport) / ctx.monthlyBudget) * 100).toFixed(1)}%`
    : "No monthly budget set for this month.";

  const categoryLines = ctx.expenses.byCategory
    .map((c) => {
      const budgetStr = c.budget
        ? ` (budget: $${c.budget.toFixed(2)}, ${((c.amount / c.budget) * 100).toFixed(0)}% used)`
        : "";
      return `  - ${c.category}: $${c.amount.toFixed(2)}${budgetStr}`;
    })
    .join("\n");

  const goalLines = ctx.goals
    .map(
      (g) =>
        `  - ${g.name}: ${g.progressPct.toFixed(1)}% complete, needs $${g.requiredMonthly.toFixed(0)}/mo (priority: ${g.priority})`
    )
    .join("\n");

  const investmentLines = ctx.investments
    .map(
      (inv) =>
        `  - ${inv.accountType}: balance $${inv.balance.toFixed(2)}, contributed $${inv.contribution.toFixed(2)} this month`
    )
    .join("\n");

  const prevMonthLine = ctx.previousMonth
    ? `Previous month: income $${ctx.previousMonth.income.toFixed(2)}, expenses $${ctx.previousMonth.expenses.toFixed(2)}, surplus $${ctx.previousMonth.surplus.toFixed(2)}`
    : "No previous month data available.";

  return `You are a trusted personal finance advisor analyzing the family financial data for ${ctx.month} (CAD).
The family consists of Dishant and Jhanvi. Please provide concise, actionable, and encouraging insights.

## FINANCIAL SUMMARY FOR ${ctx.month}

### Income
- Dishant (net): $${ctx.income.dishant.toFixed(2)}
- Jhanvi (net): $${ctx.income.jhanvi.toFixed(2)}
- Dividend income: $${ctx.income.dividend.toFixed(2)}
- Bonus/extra income: $${ctx.income.bonus.toFixed(2)}
- **Total income: $${ctx.income.total.toFixed(2)}**

### Expenses
- Total expenses: $${ctx.expenses.total.toFixed(2)}
- Family Support (excluded from budget tracking): $${ctx.expenses.familySupport.toFixed(2)}
By category:
${categoryLines}

### Budget
${budgetLine}

### Monthly Surplus
**$${ctx.surplus.toFixed(2)} CAD** (Income - Expenses - Family Support tracked separately)

### Investments
${investmentLines}

### Goals Progress
${goalLines}

### Month-over-Month
${prevMonthLine}

---

Please provide your response structured in these exact sections:

## 🔍 Key Observations
(2-3 bullet points about notable patterns this month)

## ⚠️ Risks & Watch-outs
(1-3 bullet points about areas of concern or over-spending)

## 💡 Recommendations
(3-4 specific, actionable suggestions for next month)

## 🎯 Goal Focus
(1-2 sentences on which goal to prioritize and why)

## ✅ Positive Note
(One encouraging observation about what Dishant and Jhanvi are doing well)

Keep the tone warm, practical, and specific to their numbers. Use CAD formatting.`;
}
