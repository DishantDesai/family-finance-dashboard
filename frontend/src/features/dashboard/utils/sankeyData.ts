import type { DashboardSummary } from "../types/dashboard.types";

export interface SankeyNodeDatum {
  name: string;
  color: string;
}

export interface SankeyLinkDatum {
  source: number;
  target: number;
  value: number;
}

export interface MoneyFlowSankeyData {
  nodes: SankeyNodeDatum[];
  links: SankeyLinkDatum[];
}

const HUB_COLOR = "#4f46e5";
const INCOME_SOURCE_COLOR = "#10b981";
const SAVINGS_COLOR = "#059669";
const SHORTFALL_COLOR = "#e11d48";

/**
 * Shapes DashboardSummary into a 3-layer Sankey: income sources -> "Income"
 * hub -> expense categories (+ a terminal Savings or Shortfall node).
 *
 * Flow conservation is kept correct in both directions:
 * - Surplus month: hub inflows = income sources; hub outflows = categories + Savings (value = cashFlow)
 * - Deficit month: hub inflows = income sources + a synthetic Shortfall node (value = |cashFlow|),
 *   so inflow total still equals outflow total (= total expenses). Modeling the deficit as an
 *   inflow rather than a negative-width outflow, since Sankey links can't carry negative value.
 */
export function buildMoneyFlowSankeyData(summary: DashboardSummary): MoneyFlowSankeyData | null {
  const { incomeSources, expenseBreakdown, kpis } = summary;

  const categoriesWithSpend = expenseBreakdown.filter((c) => c.actual > 0);
  if (incomeSources.length === 0 && categoriesWithSpend.length === 0) return null;

  const nodes: SankeyNodeDatum[] = [];
  const links: SankeyLinkDatum[] = [];

  const hubIndex = incomeSources.length;
  nodes.push(
    ...incomeSources.map((s) => ({ name: s.source, color: INCOME_SOURCE_COLOR })),
    { name: "Income", color: HUB_COLOR },
  );

  incomeSources.forEach((source, i) => {
    if (source.amount > 0) links.push({ source: i, target: hubIndex, value: source.amount });
  });

  const isDeficit = kpis.cashFlow < 0;
  if (isDeficit && kpis.totalIncome > 0) {
    // Only meaningful when there's real income to contrast against — a
    // zero-income, all-expense month has nothing to show as a "shortfall".
    const shortfallIndex = nodes.length;
    nodes.push({ name: "Shortfall", color: SHORTFALL_COLOR });
    links.push({ source: shortfallIndex, target: hubIndex, value: Math.abs(kpis.cashFlow) });
  }

  categoriesWithSpend.forEach((cat) => {
    const index = nodes.length;
    nodes.push({ name: cat.categoryName, color: cat.color });
    links.push({ source: hubIndex, target: index, value: cat.actual });
  });

  if (!isDeficit && kpis.cashFlow > 0) {
    const savingsIndex = nodes.length;
    nodes.push({ name: "Savings", color: SAVINGS_COLOR });
    links.push({ source: hubIndex, target: savingsIndex, value: kpis.cashFlow });
  }

  // A lone hub with no links in either direction isn't a renderable flow.
  if (links.length === 0) return null;

  return { nodes, links };
}
