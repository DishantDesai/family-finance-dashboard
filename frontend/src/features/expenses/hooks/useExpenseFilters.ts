import { useAppSelector, useAppDispatch } from "@/store";
import {
  setOwnerFilter,
  setCategoryFilter,
  setAccountFilter,
  setSearchText,
} from "@/store/slices/expenseSlice";
import type { Owner } from "@/lib/constants/enums";

export function useExpenseFilters() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((s) => s.expenses.filters);

  return {
    filters,
    setOwnerFilter: (owner: Owner | "all") => dispatch(setOwnerFilter(owner)),
    setCategoryFilter: (categoryId: string | null) => dispatch(setCategoryFilter(categoryId)),
    setAccountFilter: (accountId: string | null) => dispatch(setAccountFilter(accountId)),
    setSearchText: (text: string) => dispatch(setSearchText(text)),
  };
}
