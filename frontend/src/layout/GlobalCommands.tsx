import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CreditCard,
  TrendingUp,
  Target,
  Wallet,
  Tag,
  Sparkles,
  Landmark,
  DollarSign,
  Repeat,
} from "lucide-react";
import { useCommandPalette, type Command } from "@/lib/context/CommandPaletteContext";

const NAV_COMMANDS = [
  { id: "nav-dashboard", to: "/", label: "Dashboard", icon: LayoutDashboard },
  { id: "nav-expenses", to: "/expenses", label: "Transactions", icon: CreditCard },
  { id: "nav-investments", to: "/investments", label: "Investments", icon: TrendingUp },
  { id: "nav-goals", to: "/goals", label: "Goals", icon: Target },
  { id: "nav-budgets", to: "/budgets", label: "Budgets", icon: Wallet },
  { id: "nav-subscriptions", to: "/subscriptions", label: "Subscriptions", icon: Repeat },
  { id: "nav-categories", to: "/categories", label: "Categories", icon: Tag },
  { id: "nav-accounts", to: "/accounts", label: "Accounts", icon: Landmark },
  { id: "nav-ai-insights", to: "/ai-insights", label: "AI Insights", icon: Sparkles },
] as const;

const ADD_COMMANDS = [
  { id: "add-expense", to: "/expenses", label: "Add Expense", icon: CreditCard },
  { id: "add-income", to: "/income", label: "Add Income", icon: DollarSign },
  { id: "add-goal", to: "/goals", label: "Add Goal", icon: Target },
] as const;

/**
 * Registers the baseline global commands (navigate to each page, jump to an
 * add flow) into the command palette. Mounted once at the app shell level —
 * individual pages can register their own additional commands the same way
 * via useRegisterCommand.
 */
export function GlobalCommands() {
  const navigate = useNavigate();
  const { registerCommand, unregisterCommand } = useCommandPalette();

  useEffect(() => {
    const commands: Command[] = [
      ...NAV_COMMANDS.map((item) => ({
        id: item.id,
        label: item.label,
        section: "Go to",
        icon: item.icon,
        perform: () => navigate(item.to),
      })),
      ...ADD_COMMANDS.map((item) => ({
        id: item.id,
        label: item.label,
        section: "Quick add",
        icon: item.icon,
        perform: () => navigate(item.to, { state: { openForm: true } }),
      })),
    ];

    commands.forEach(registerCommand);
    return () => {
      commands.forEach((c) => unregisterCommand(c.id));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
