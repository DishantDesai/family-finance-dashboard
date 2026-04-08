import { RadialBarChart, RadialBar, Legend, ResponsiveContainer, Tooltip } from "recharts";
import { progressPct } from "@/lib/helpers/calculations";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import type { GoalSummary } from "../../types/dashboard.types";

interface GoalProgressWidgetProps {
  goals?: GoalSummary[];
}

export function GoalProgressWidget({ goals }: GoalProgressWidgetProps) {
  if (!goals) return <div className="card h-72 animate-pulse bg-slate-100 rounded-xl" />;

  const activeGoals = goals.filter((g) => g.status === "active").slice(0, 5);

  if (activeGoals.length === 0) {
    return (
      <div className="card">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">Goal Progress</h3>
        <EmptyState title="No active goals" description="Add goals to track your progress." icon="🎯" />
      </div>
    );
  }

  const data = activeGoals.map((g) => ({
    name: `${g.emoji} ${g.name}`,
    value: progressPct(g.savedAmount, g.targetAmount),
    fill: g.color,
  }));

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-slate-700 mb-2">Goal Progress</h3>
      <ResponsiveContainer width="100%" height={220}>
        <RadialBarChart
          cx="50%"
          cy="50%"
          innerRadius={20}
          outerRadius={90}
          barSize={10}
          data={data}
          startAngle={180}
          endAngle={0}
        >
          <RadialBar background dataKey="value" cornerRadius={5} />
          <Legend
            wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
            formatter={(v) => <span className="text-slate-600">{v}</span>}
          />
          <Tooltip
            formatter={(v: unknown) => [`${Number(v).toFixed(1)}%`, "Progress"]}
            contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
          />
        </RadialBarChart>
      </ResponsiveContainer>
    </div>
  );
}
