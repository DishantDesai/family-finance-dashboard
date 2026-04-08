import { useState } from "react";
import { Sparkles, Clock } from "lucide-react";
import { PageHeader } from "@/layout/PageHeader";
import { Button } from "@/shared/atoms/Button/Button";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { EmptyState } from "@/shared/molecules/EmptyState/EmptyState";
import { MonthPicker } from "@/shared/molecules/MonthPicker/MonthPicker";
import { currentMonthKey, monthLabel, monthShortLabel, formatDate } from "@/lib/helpers/dates";
import toast from "react-hot-toast";
import {
  useAIInsightHistory,
  useAIInsight,
  useGenerateInsight,
} from "./hooks/useAIInsights";
import { InsightCard } from "./components/organisms/InsightCard";

export function AIInsightsPage() {
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey());

  const { data: history = [], isLoading: historyLoading } = useAIInsightHistory();
  const { data: insight, isLoading: insightLoading } = useAIInsight(selectedMonth);
  const generateMutation = useGenerateInsight();

  const handleGenerate = async () => {
    try {
      await generateMutation.mutateAsync(selectedMonth);
      toast.success(`Insight generated for ${monthLabel(selectedMonth)}`);
    } catch {
      toast.error("Failed to generate insight. Please try again.");
    }
  };

  const isGenerating = generateMutation.isPending;
  const hasInsight = Boolean(insight);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="AI Insights"
        subtitle="Monthly financial analysis powered by Claude AI"
        showMonthPicker={false}
        actions={
          <div className="flex items-center gap-3">
            <MonthPicker value={selectedMonth} onChange={setSelectedMonth} label="View month" />
            <Button
              onClick={handleGenerate}
              loading={isGenerating}
              size="sm"
            >
              {!isGenerating && <Sparkles className="h-4 w-4" />}
              {isGenerating ? "Generating…" : hasInsight ? "Regenerate" : "Generate Insight"}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 items-start">
        {/* History sidebar */}
        <aside className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Past Insights
            </p>
          </div>

          {historyLoading ? (
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
              <span className="text-3xl mb-2">✨</span>
              <p className="text-sm text-slate-500">No insights yet. Generate your first one!</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((item) => (
                <li key={item._id}>
                  <button
                    onClick={() => setSelectedMonth(item.month)}
                    className={[
                      "w-full text-left px-4 py-3 transition-colors",
                      selectedMonth === item.month
                        ? "bg-indigo-50 text-indigo-700"
                        : "hover:bg-slate-50 text-slate-700",
                    ].join(" ")}
                  >
                    <p className="text-sm font-medium">{monthShortLabel(item.month)}</p>
                    <div className="flex items-center gap-1 mt-0.5 text-xs text-slate-400">
                      <Clock className="h-3 w-3 flex-shrink-0" />
                      {formatDate(item.generatedAt)}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Main content */}
        <div className="min-w-0">
          {isGenerating ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center gap-4 text-center">
              <div className="h-12 w-12 rounded-full bg-indigo-50 flex items-center justify-center">
                <Sparkles className="h-6 w-6 text-indigo-500 animate-pulse" />
              </div>
              <div>
                <p className="text-base font-semibold text-slate-800">Analysing your finances…</p>
                <p className="text-sm text-slate-500 mt-1">
                  Claude is reviewing your income, expenses, goals, and investments for{" "}
                  <span className="font-medium">{monthLabel(selectedMonth)}</span>.
                </p>
              </div>
              <div className="flex gap-1.5 mt-2">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-2 w-2 rounded-full bg-indigo-400 animate-bounce"
                    style={{ animationDelay: `${i * 150}ms` }}
                  />
                ))}
              </div>
            </div>
          ) : insightLoading ? (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-64 rounded-xl" />
            </div>
          ) : hasInsight && insight ? (
            <InsightCard insight={insight} />
          ) : (
            <EmptyState
              icon="🤖"
              title={`No insight for ${monthLabel(selectedMonth)}`}
              description="Generate an AI-powered analysis of your finances for this month. Claude will review your income, spending, goals, and investments."
              action={{
                label: `Generate for ${monthLabel(selectedMonth)}`,
                onClick: handleGenerate,
              }}
            />
          )}

          {/* Regenerate notice when insight already exists */}
          {hasInsight && !isGenerating && (
            <p className="mt-3 text-xs text-slate-400 text-center">
              Insight already generated for this month. Use &ldquo;Regenerate&rdquo; to refresh it with the latest data.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
