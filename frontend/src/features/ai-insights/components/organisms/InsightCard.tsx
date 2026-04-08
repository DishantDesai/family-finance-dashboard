import { Clock, Zap } from "lucide-react";
import { Badge } from "@/shared/atoms/Badge/Badge";
import { formatDate, monthLabel } from "@/lib/helpers/dates";
import type { AIInsight } from "../../types/ai.types";

interface InsightCardProps {
  insight: AIInsight;
}

export function InsightCard({ insight }: InsightCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-slate-200 px-6 py-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              AI Financial Insights
            </p>
            <h3 className="text-lg font-semibold text-slate-800 mt-0.5">
              {monthLabel(insight.month)}
            </h3>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="accent">
              <Zap className="h-3 w-3" />
              {insight.inputTokens + insight.outputTokens} tokens
            </Badge>
            <Badge variant="neutral">
              <Clock className="h-3 w-3" />
              {formatDate(insight.generatedAt)}
            </Badge>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="px-6 py-5 flex-1 overflow-y-auto">
        <pre className="whitespace-pre-wrap text-sm text-slate-700 font-sans leading-relaxed">
          {insight.response}
        </pre>
      </div>

      {/* Footer */}
      <div className="px-6 py-3 border-t border-slate-100 flex items-center gap-4 text-xs text-slate-400 bg-slate-50">
        <span>Input tokens: {insight.inputTokens}</span>
        <span>Output tokens: {insight.outputTokens}</span>
        <span className="ml-auto">Powered by Claude AI</span>
      </div>
    </div>
  );
}
