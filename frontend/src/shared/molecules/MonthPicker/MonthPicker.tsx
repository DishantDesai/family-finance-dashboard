import { Select } from "@/shared/atoms/Select/Select";
import { recentMonths, monthLabel } from "@/lib/helpers/dates";

interface MonthPickerProps {
  value: string;
  onChange: (month: string) => void;
  label?: string;
}

export function MonthPicker({ value, onChange, label }: MonthPickerProps) {
  const months = recentMonths(24);
  return (
    <Select
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      options={months.map((m) => ({ value: m, label: monthLabel(m) }))}
      className="min-w-[180px]"
    />
  );
}
