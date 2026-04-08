import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { currentMonthKey } from "@/lib/helpers/dates";
import type { ModalType } from "@/lib/constants/enums";

interface UIState {
  selectedMonth: string;
  sidebarOpen: boolean;
  activeModal: ModalType | null;
  activeModalData: unknown;
}

const initialState: UIState = {
  selectedMonth: currentMonthKey(),
  sidebarOpen: true,
  activeModal: null,
  activeModalData: null,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setSelectedMonth(state, action: PayloadAction<string>) {
      state.selectedMonth = action.payload;
    },
    toggleSidebar(state) {
      state.sidebarOpen = !state.sidebarOpen;
    },
    openModal(state, action: PayloadAction<{ type: ModalType; data?: unknown }>) {
      state.activeModal = action.payload.type;
      state.activeModalData = action.payload.data ?? null;
    },
    closeModal(state) {
      state.activeModal = null;
      state.activeModalData = null;
    },
  },
});

export const { setSelectedMonth, toggleSidebar, openModal, closeModal } = uiSlice.actions;
export default uiSlice.reducer;
