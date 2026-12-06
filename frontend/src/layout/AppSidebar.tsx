import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  CreditCard,
  TrendingUp,
  Target,
  Wallet,
  Tag,
  Sparkles,
  Landmark,
  ChevronLeft,
  ChevronRight,
  Upload,
  Repeat,
  Settings,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store";
import { toggleSidebar } from "@/store/slices/uiSlice";
import { FinancialWeather } from "@/shared/organisms/FinancialWeather/FinancialWeather";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/expenses", label: "Transactions", icon: CreditCard },
  { to: "/investments", label: "Investments", icon: TrendingUp },
  { to: "/goals", label: "Goals", icon: Target },
  { to: "/budgets", label: "Budgets", icon: Wallet },
  { to: "/subscriptions", label: "Subscriptions", icon: Repeat },
  { to: "/categories", label: "Categories", icon: Tag },
  { to: "/accounts", label: "Accounts", icon: Landmark },
  { to: "/ai-insights", label: "AI Insights", icon: Sparkles },
  { to: "/import", label: "Import", icon: Upload },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppSidebar() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.sidebarOpen);

  return (
    <aside
      className={`bg-slate-900 text-white flex flex-col transition-all duration-300 ${
        open ? "w-56" : "w-16"
      } min-h-screen flex-shrink-0`}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-700">
        <span className="text-2xl">💰</span>
        {open && (
          <div className="flex flex-1 items-center justify-between">
            <div>
              <p className="text-sm font-bold leading-tight">Finance</p>
              <p className="text-xs text-slate-400">Dashboard</p>
            </div>
            <FinancialWeather />
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              [
                "flex items-center gap-3 px-4 py-2.5 mx-2 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-indigo-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white",
              ].join(" ")
            }
          >
            <Icon className="h-5 w-5 flex-shrink-0" />
            {open && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Toggle button */}
      <button
        onClick={() => dispatch(toggleSidebar())}
        className="flex items-center justify-center gap-2 px-4 py-3 border-t border-slate-700 text-slate-400 hover:text-white transition text-sm"
      >
        {open ? (
          <>
            <ChevronLeft className="h-4 w-4" /> <span>Collapse</span>
          </>
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
      </button>
    </aside>
  );
}
