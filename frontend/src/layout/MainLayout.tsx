import { Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { AppSidebar } from "./AppSidebar";
import { GlobalCommands } from "./GlobalCommands";
import { Toaster } from "react-hot-toast";
import { QuickAddFAB } from "@/shared/organisms/QuickAddFAB/QuickAddFAB";
import { QuickAddProvider } from "@/lib/context/QuickAddContext";
import { CommandPaletteProvider } from "@/lib/context/CommandPaletteContext";
import { CommandPalette } from "@/shared/organisms/CommandPalette/CommandPalette";

export function MainLayout() {
  const location = useLocation();

  return (
    <CommandPaletteProvider>
      <QuickAddProvider>
        <GlobalCommands />
        <div
          className="flex min-h-screen bg-slate-50"
          style={{ height: "100vh" }}
        >
          <AppSidebar />
          <main className="flex-1 overflow-y-auto relative">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="max-w-7xl mx-auto px-6 py-8"
            >
              <Outlet />
            </motion.div>
            <QuickAddFAB />
          </main>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3000,
              style: {
                borderRadius: "10px",
                fontFamily: "Inter, system-ui, sans-serif",
                fontSize: "14px",
              },
            }}
          />
        </div>
        <CommandPalette />
      </QuickAddProvider>
    </CommandPaletteProvider>
  );
}
