import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { GoalStatus } from "@/lib/constants/enums";

interface GoalState {
  filterStatus: GoalStatus | "all";
  sortBy: "priority" | "progress" | "deadline";
}

const initialState: GoalState = {
  filterStatus: "active",
  sortBy: "priority",
};

const goalSlice = createSlice({
  name: "goals",
  initialState,
  reducers: {
    setFilterStatus(state, action: PayloadAction<GoalStatus | "all">) {
      state.filterStatus = action.payload;
    },
    setSortBy(state, action: PayloadAction<GoalState["sortBy"]>) {
      state.sortBy = action.payload;
    },
  },
});

export const { setFilterStatus, setSortBy } = goalSlice.actions;
export default goalSlice.reducer;
