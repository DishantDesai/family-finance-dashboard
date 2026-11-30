interface BillCountdownRingProps {
  daysUntilDue: number;
  size?: number;
}

/**
 * Small radial countdown for an upcoming recurring bill. Fill grows (and
 * color escalates) as the due date approaches — urgency at a glance without
 * a full sentence.
 */
export function BillCountdownRing({ daysUntilDue, size = 24 }: BillCountdownRingProps) {
  const strokeWidth = 3;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = Math.min(1, Math.max(0, 1 - daysUntilDue / 30));
  const offset = circumference * (1 - fraction);

  const color = daysUntilDue <= 2 ? "#e11d48" : daysUntilDue <= 7 ? "#f59e0b" : "#4f46e5";
  const label =
    daysUntilDue <= 0 ? "Due today" : `Due in ${daysUntilDue} day${daysUntilDue === 1 ? "" : "s"}`;

  return (
    <div
      className="relative flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size }}
      title={label}
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span
        className="absolute font-bold tabular-nums"
        style={{ color, fontSize: size <= 24 ? "8px" : "10px" }}
      >
        {Math.max(0, daysUntilDue)}
      </span>
    </div>
  );
}
