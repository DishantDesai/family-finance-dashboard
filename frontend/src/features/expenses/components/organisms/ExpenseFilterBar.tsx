import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { OwnerToggle } from "@/shared/molecules/OwnerToggle/OwnerToggle";
import { Select } from "@/shared/atoms/Select/Select";
import { Input } from "@/shared/atoms/Input/Input";
import { apiClient } from "@/lib/api/client";
import { useExpenseFilters } from "../../hooks/useExpenseFilters";

interface Category {
  _id: string;
  name: string;
  emoji: string;
}

async function fetchCategories(): Promise<Category[]> {
  const res = await apiClient.get<{ data: Category[] }>("/categories");
  return res.data.data;
}

export function ExpenseFilterBar() {
  const { filters, setOwnerFilter, setCategoryFilter, setSearchText } = useExpenseFilters();

  const { data: categories = [] } = useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: fetchCategories,
  });

  const categoryOptions = [
    { value: "", label: "All Categories" },
    ...categories.map((c) => ({ value: c._id, label: `${c.emoji} ${c.name}` })),
  ];

  return (
    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
      <OwnerToggle value={filters.owner} onChange={setOwnerFilter} />

      <Select
        options={categoryOptions}
        value={filters.categoryId ?? ""}
        onChange={(e) => setCategoryFilter(e.target.value || null)}
        className="min-w-[180px]"
      />

      <Input
        placeholder="Search notes..."
        value={filters.searchText}
        onChange={(e) => setSearchText(e.target.value)}
        className="min-w-[200px]"
      />
    </div>
  );
}
