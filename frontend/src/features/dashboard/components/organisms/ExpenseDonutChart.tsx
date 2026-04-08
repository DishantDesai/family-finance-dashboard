import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { formatCAD } from "@/lib/helpers/currency";
import { transformExpenseByCategory } from "@/lib/helpers/chartTransformers";
import type { ExpenseByCategoryItem } from "../../types/dashboard.types";

interface ExpenseDonutChartProps {
  expensesByCategory?: ExpenseByCategoryItem[];
}

export function ExpenseDonutChart({ expensesByCategory }: ExpenseDonutChartProps) {
  if (!expensesByCategory) return <div className="card h-72 animate-pulse bg-slate-100 rounded-xl" />;

  const data = transformExpenseByCategory(
    expensesByCategory.map((e) => ({
      categoryName: e.cat?.name ?? "Unknown",
      categoryColor: e.cat?.color ?? "#94a3b8",
      total: e.total,
    }))
  );

  if (data.length === 0) {
    return (
      <div className="card flex items-center justify-center h-72 text-slate-400 text-sm">
        No expenses this month
      </div>
    );
  }

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Expenses by Category</h3>
      <ResponsiveContainer width="100%" height={240}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={90}
            paddingAngle={2}
            dataKey="value"
          >
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Pie>
          <Tooltip
            formatter={(v: unknown) => formatCAD(Number(v))}
            contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
          />
          <Legend
            wrapperStyle={{ fontSize: 11 }}
            formatter={(value) => <span className="text-slate-600">{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
