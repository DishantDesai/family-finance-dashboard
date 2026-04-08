import { configureStore } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import uiReducer from "./slices/uiSlice";
import expenseReducer from "./slices/expenseSlice";
import incomeReducer from "./slices/incomeSlice";
import investmentReducer from "./slices/investmentSlice";
import goalReducer from "./slices/goalSlice";
import budgetReducer from "./slices/budgetSlice";

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    expenses: expenseReducer,
    income: incomeReducer,
    investments: investmentReducer,
    goals: goalReducer,
    budgets: budgetReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector = <T>(selector: (state: RootState) => T): T =>
  useSelector<RootState, T>(selector);
