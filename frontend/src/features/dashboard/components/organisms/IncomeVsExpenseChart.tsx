import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { transformMonthlyIncomeExpense } from "@/lib/helpers/chartTransformers";
import { formatCADCompact } from "@/lib/helpers/currency";
import type { ChartHistoryItem } from "../../types/dashboard.types";

interface IncomeVsExpenseChartProps {
  chartHistory?: ChartHistoryItem;
}

export function IncomeVsExpenseChart({ chartHistory }: IncomeVsExpenseChartProps) {
  if (!chartHistory) return <div className="card h-72 animate-pulse bg-slate-100 rounded-xl" />;

  const data = transformMonthlyIncomeExpense(
    chartHistory.months,
    chartHistory.income,
    chartHistory.expenses
  );

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Income vs Expenses (6 months)</h3>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} barSize={14} barGap={2}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} />
          <YAxis tickFormatter={(v) => formatCADCompact(v)} tick={{ fontSize: 11, fill: "#94a3b8" }} />
          <Tooltip
            formatter={(v: unknown) => formatCADCompact(Number(v))}
            contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="Dishant Income" fill="#059669" radius={[3, 3, 0, 0]} />
          <Bar dataKey="Jhanvi Income" fill="#0891b2" radius={[3, 3, 0, 0]} />
          <Bar dataKey="Expenses" fill="#e11d48" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
