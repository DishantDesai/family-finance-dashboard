import {
  ResponsiveContainer,
  Sankey,
  type SankeyLinkProps,
  type SankeyNodeProps,
} from "recharts";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { formatCAD } from "@/lib/helpers/currency";
import { buildMoneyFlowSankeyData } from "../../utils/sankeyData";
import type { DashboardSummary } from "../../types/dashboard.types";

interface MoneyFlowSankeyCardProps {
  summary: DashboardSummary;
}

interface FlowNode {
  name: string;
  color: string;
  value: number;
}

function FlowNodeShape(props: SankeyNodeProps) {
  const { x, y, width, height, payload, index } = props;
  const { name, color, value } = payload as unknown as FlowNode;
  const isLeftColumn = index === 0 || x < 40;

  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={color} fillOpacity={0.85} rx={2} />
      <text
        x={isLeftColumn ? x - 6 : x + width + 6}
        y={y + height / 2}
        textAnchor={isLeftColumn ? "end" : "start"}
        dominantBaseline="middle"
        className="fill-slate-700"
        fontSize={11}
        fontWeight={600}
      >
        {name}
      </text>
      <text
        x={isLeftColumn ? x - 6 : x + width + 6}
        y={y + height / 2 + 13}
        textAnchor={isLeftColumn ? "end" : "start"}
        dominantBaseline="middle"
        className="fill-slate-400"
        fontSize={10}
      >
        {formatCAD(value)}
      </text>
    </g>
  );
}

function FlowLinkShape(props: SankeyLinkProps) {
  const { sourceX, sourceY, sourceControlX, targetControlX, targetX, targetY, linkWidth, payload } =
    props;
  const color = (payload.source as unknown as FlowNode).color ?? "#94a3b8";

  return (
    <path
      d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none"
      stroke={color}
      strokeWidth={linkWidth}
      strokeOpacity={0.25}
    />
  );
}

/**
 * Opt-in dashboard widget — animated income -> categories -> savings/deficit
 * flow. Purely derived from the existing dashboard summary payload, no new
 * backend endpoint. See buildMoneyFlowSankeyData for the flow-conservation
 * logic (deficit months model the shortfall as an inflow, not a negative
 * outflow, since Sankey links can't carry negative value).
 */
export function MoneyFlowSankeyCard({ summary }: MoneyFlowSankeyCardProps) {
  const data = buildMoneyFlowSankeyData(summary);

  if (!data) {
    return (
      <div className="card">
        <h3 className="page-heading text-base mb-3">Money Flow</h3>
        <EmptyState
          title="Not enough data yet"
          description="Add income and expenses this month to see the flow."
          icon="🌊"
        />
      </div>
    );
  }

  return (
    <div className="card">
      <h3 className="page-heading text-base mb-1">Money Flow</h3>
      <p className="text-xs text-slate-400 mb-3">
        Where {summary.month} came from, and where it went
      </p>
      <ResponsiveContainer width="100%" height={320}>
        <Sankey
          data={data}
          nodePadding={24}
          nodeWidth={12}
          margin={{ top: 10, right: 110, bottom: 10, left: 110 }}
          node={FlowNodeShape}
          link={FlowLinkShape}
        />
      </ResponsiveContainer>
    </div>
  );
}
