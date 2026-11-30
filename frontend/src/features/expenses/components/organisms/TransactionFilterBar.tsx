import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { OwnerToggle } from "@/shared/molecules/OwnerToggle/OwnerToggle";
import { Select } from "@/shared/atoms/Select/Select";
import { Input } from "@/shared/atoms/Input/Input";
import { apiClient } from "@/lib/api/client";
import { useExpenseFilters } from "../../hooks/useExpenseFilters";
import { useAccounts } from "../../hooks/useAccounts";
import { useIncomeSources } from "@/features/income/hooks/useIncome";
import type { Owner, IncomeType } from "@/lib/constants/enums";
import type { TransactionView } from "./TransactionMonthGroup";

interface Category {
  _id: string;
  name: string;
  emoji: string;
}

async function fetchCategories(): Promise<Category[]> {
  const res = await apiClient.get<{ data: Category[] }>("/categories");
  return res.data.data;
}

interface TransactionFilterBarProps {
  view: TransactionView;
  /** Income-side filters (page-local state) */
  incomeOwner: Owner | "all";
  onIncomeOwnerChange: (o: Owner | "all") => void;
  incomeType: IncomeType | "all";
  onIncomeTypeChange: (t: IncomeType | "all") => void;
}

export function TransactionFilterBar({
  view,
  incomeOwner,
  onIncomeOwnerChange,
  incomeType,
  onIncomeTypeChange,
}: TransactionFilterBarProps) {
  const { filters, setOwnerFilter, setCategoryFilter, setAccountFilter, setSearchText } =
    useExpenseFilters();

  const { data: categories = [] } = useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: fetchCategories,
  });
  const { data: accounts = [] } = useAccounts();
  const { data: sources = [] } = useIncomeSources();

  const categoryOptions = [
    { value: "", label: "All Categories" },
    ...categories.map((c) => ({ value: c._id, label: `${c.emoji} ${c.name}` })),
  ];

  const accountOptions = [
    { value: "", label: "All Accounts" },
    ...accounts.map((a) => ({ value: a._id, label: `${a.emoji} ${a.name}` })),
  ];

  const sourceOptions = [
    { value: "all", label: "All Sources" },
    { value: "salary", label: "Salary" },
    { value: "bonus", label: "Bonus" },
    { value: "dividend", label: "Dividend" },
    { value: "other", label: "Other" },
  ];

  // For "All" view, owner filter applies to both — use expense slice as the source of truth
  const ownerValue = view === "income" ? incomeOwner : filters.owner;
  const handleOwnerChange = (o: Owner | "all") => {
    if (view === "income") {
      onIncomeOwnerChange(o);
    } else if (view === "expense") {
      setOwnerFilter(o);
    } else {
      // All: apply to both
      setOwnerFilter(o);
      onIncomeOwnerChange(o);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center flex-wrap">
      <OwnerToggle value={ownerValue} onChange={handleOwnerChange} />

      {view === "expense" && (
        <Select
          options={categoryOptions}
          value={filters.categoryId ?? ""}
          onChange={(e) => setCategoryFilter(e.target.value || null)}
          className="min-w-[180px]"
        />
      )}

      {view !== "income" && accounts.length > 0 && (
        <Select
          options={accountOptions}
          value={filters.accountId ?? ""}
          onChange={(e) => setAccountFilter(e.target.value || null)}
          className="min-w-[180px]"
        />
      )}

      {view === "income" && (
        <>
          <Select
            options={sourceOptions}
            value={incomeType}
            onChange={(e) =>
              onIncomeTypeChange(e.target.value as IncomeType | "all")
            }
            className="min-w-[160px]"
          />
          {sources.length > 0 && (
            <span className="text-xs text-slate-400">
              {sources.length} source{sources.length !== 1 ? "s" : ""} on file
            </span>
          )}
        </>
      )}

      <Input
        placeholder="Search notes..."
        value={filters.searchText}
        onChange={(e) => setSearchText(e.target.value)}
        className="min-w-[200px]"
      />
    </div>
  );
}
