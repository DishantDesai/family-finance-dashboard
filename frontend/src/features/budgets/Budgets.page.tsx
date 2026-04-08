import { useQuery } from "@tanstack/react-query";
import { useAppSelector } from "@/store";
import { PageHeader } from "@/layout/PageHeader";
import { Skeleton } from "@/shared/atoms/Skeleton/Skeleton";
import { QUERY_KEYS } from "@/lib/constants/queryKeys";
import { apiClient } from "@/lib/api/client";
import { useBudgetStatus } from "./hooks/useBudgets";
import { MonthlyBudgetCard } from "./components/organisms/MonthlyBudgetCard";
import { CategoryBudgetGrid } from "./components/organisms/CategoryBudgetGrid";

interface Category {
  _id: string;
  name: string;
  emoji: string;
  color: string;
}

async function fetchCategories(): Promise<Category[]> {
  const res = await apiClient.get<{ data: Category[] }>("/categories");
  return res.data.data;
}

export function BudgetsPage() {
  const selectedMonth = useAppSelector((s) => s.ui.selectedMonth);

  const { data: budgetStatuses = [], isLoading: statusLoading } = useBudgetStatus(selectedMonth);
  const { data: allCategories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: QUERY_KEYS.categories(),
    queryFn: fetchCategories,
  });

  const budgetedCategoryIds = new Set(budgetStatuses.map((bs) => bs.categoryId._id));
  const unbudgetedCategories = allCategories.filter(
    (cat) => !budgetedCategoryIds.has(cat._id)
  );

  const isLoading = statusLoading || categoriesLoading;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Budgets"
        subtitle="Set and track spending budgets by category"
      />

      <MonthlyBudgetCard month={selectedMonth} />

      <div>
        <h2 className="text-base font-semibold text-slate-700 mb-3">Category Budgets</h2>
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-36 rounded-xl" />
            ))}
          </div>
        ) : (
          <CategoryBudgetGrid
            budgetStatuses={budgetStatuses}
            unbudgetedCategories={unbudgetedCategories}
            month={selectedMonth}
          />
        )}
      </div>
    </div>
  );
}
