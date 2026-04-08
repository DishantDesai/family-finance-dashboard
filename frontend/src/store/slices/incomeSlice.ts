import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Owner, IncomeType } from "@/lib/constants/enums";

interface IncomeState {
  filters: {
    owner: Owner | "all";
    type: IncomeType | "all";
  };
}

const initialState: IncomeState = {
  filters: { owner: "all", type: "all" },
};

const incomeSlice = createSlice({
  name: "income",
  initialState,
  reducers: {
    setOwnerFilter(state, action: PayloadAction<Owner | "all">) {
      state.filters.owner = action.payload;
    },
    setTypeFilter(state, action: PayloadAction<IncomeType | "all">) {
      state.filters.type = action.payload;
    },
  },
});

export const { setOwnerFilter, setTypeFilter } = incomeSlice.actions;
export default incomeSlice.reducer;
