import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AccountType, ChartPeriod } from "@/lib/constants/enums";

interface InvestmentState {
  selectedAccount: AccountType | "all";
  chartPeriod: ChartPeriod;
}

const initialState: InvestmentState = {
  selectedAccount: "all",
  chartPeriod: "12m",
};

const investmentSlice = createSlice({
  name: "investments",
  initialState,
  reducers: {
    setSelectedAccount(state, action: PayloadAction<AccountType | "all">) {
      state.selectedAccount = action.payload;
    },
    setChartPeriod(state, action: PayloadAction<ChartPeriod>) {
      state.chartPeriod = action.payload;
    },
  },
});

export const { setSelectedAccount, setChartPeriod } = investmentSlice.actions;
export default investmentSlice.reducer;
