import { useAppSelector, useAppDispatch } from "@/store";
import { setOwnerFilter, setTypeFilter } from "@/store/slices/incomeSlice";
import { OwnerToggle } from "@/shared/molecules/OwnerToggle/OwnerToggle";
import { Select } from "@/shared/atoms/Select/Select";
import type { Owner, IncomeType } from "@/lib/constants/enums";

const TYPE_OPTIONS = [
  { value: "all", label: "All Types" },
  { value: "salary", label: "Salary" },
  { value: "bonus", label: "Bonus" },
  { value: "dividend", label: "Dividend" },
  { value: "other", label: "Other" },
];

export function IncomeFilterBar() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((s) => s.income.filters);

  return (
    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
      <OwnerToggle
        value={filters.owner}
        onChange={(owner) => dispatch(setOwnerFilter(owner as Owner | "all"))}
      />
      <Select
        options={TYPE_OPTIONS}
        value={filters.type}
        onChange={(e) => dispatch(setTypeFilter(e.target.value as IncomeType | "all"))}
        className="min-w-[160px]"
      />
    </div>
  );
}
