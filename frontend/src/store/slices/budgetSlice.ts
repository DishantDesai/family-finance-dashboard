import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

interface BudgetState {
  viewMode: "cards" | "table";
}

const initialState: BudgetState = {
  viewMode: "cards",
};

const budgetSlice = createSlice({
  name: "budgets",
  initialState,
  reducers: {
    setViewMode(state, action: PayloadAction<BudgetState["viewMode"]>) {
      state.viewMode = action.payload;
    },
  },
});

export const { setViewMode } = budgetSlice.actions;
export default budgetSlice.reducer;
