import type { Owner } from "@/lib/constants/enums";

type OwnerFilter = Owner | "all";

interface OwnerToggleProps {
  value: OwnerFilter;
  onChange: (owner: OwnerFilter) => void;
}

const OPTIONS: Array<{ value: OwnerFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "Dishant", label: "Dishant" },
  { value: "Jhanvi", label: "Jhanvi" },
];

export function OwnerToggle({ value, onChange }: OwnerToggleProps) {
  return (
    <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden bg-white">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={[
            "px-3 py-1.5 text-sm font-medium transition-colors",
            value === opt.value
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-50",
          ].join(" ")}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
