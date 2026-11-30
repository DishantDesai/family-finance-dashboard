import { Sun, CloudSun, Cloud, CloudRain, CloudLightning, type LucideIcon } from "lucide-react";
import { useDashboard } from "@/features/dashboard/hooks/useDashboard";
import { currentMonthKey } from "@/lib/helpers/dates";
import type { HealthGrade } from "@/features/dashboard/types/dashboard.types";

const GRADE_WEATHER: Record<HealthGrade, { icon: LucideIcon; color: string; label: string }> = {
  A: { icon: Sun, color: "#facc15", label: "Excellent" },
  B: { icon: CloudSun, color: "#a3e635", label: "Good" },
  C: { icon: Cloud, color: "#94a3b8", label: "Okay" },
  D: { icon: CloudRain, color: "#60a5fa", label: "Struggling" },
  F: { icon: CloudLightning, color: "#f87171", label: "Needs attention" },
};

/**
 * Tiny ambient status icon reflecting the current month's financial health
 * grade (reuses the dashboard's existing gradeFor()/savingsRateOf() scoring
 * — no new scoring logic here). Renders nothing while loading/on error so
 * it never causes layout shift or shows a misleading default state.
 */
export function FinancialWeather() {
  const { data } = useDashboard(currentMonthKey());

  if (!data) return null;

  const { icon: Icon, color, label } = GRADE_WEATHER[data.healthScore.grade];

  return (
    <div
      className="flex items-center justify-center"
      title={`Financial health: ${data.healthScore.grade} · ${label}`}
      aria-label={`Financial health grade ${data.healthScore.grade}: ${label}`}
    >
      <Icon className="h-5 w-5" style={{ color }} />
    </div>
  );
}
