import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Owner } from "@/lib/constants/enums";

interface ExpenseFilters {
  owner: Owner | "all";
  categoryId: string | null;
  accountId: string | null;
  searchText: string;
}

interface ExpenseState {
  filters: ExpenseFilters;
  sortBy: "date" | "amount" | "category";
  sortDir: "asc" | "desc";
}

const initialState: ExpenseState = {
  filters: { owner: "all", categoryId: null, accountId: null, searchText: "" },
  sortBy: "date",
  sortDir: "desc",
};

const expenseSlice = createSlice({
  name: "expenses",
  initialState,
  reducers: {
    setOwnerFilter(state, action: PayloadAction<Owner | "all">) {
      state.filters.owner = action.payload;
    },
    setCategoryFilter(state, action: PayloadAction<string | null>) {
      state.filters.categoryId = action.payload;
    },
    setAccountFilter(state, action: PayloadAction<string | null>) {
      state.filters.accountId = action.payload;
    },
    setSearchText(state, action: PayloadAction<string>) {
      state.filters.searchText = action.payload;
    },
    setSort(state, action: PayloadAction<{ by: ExpenseState["sortBy"]; dir: "asc" | "desc" }>) {
      state.sortBy = action.payload.by;
      state.sortDir = action.payload.dir;
    },
    resetFilters(state) {
      state.filters = initialState.filters;
    },
  },
});

export const {
  setOwnerFilter,
  setCategoryFilter,
  setAccountFilter,
  setSearchText,
  setSort,
  resetFilters,
} = expenseSlice.actions;
export default expenseSlice.reducer;
