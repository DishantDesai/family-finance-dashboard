import { Routes, Route } from "react-router-dom";
import { MainLayout } from "./MainLayout";
import { lazy, Suspense } from "react";
import { Spinner } from "@/shared/atoms/Spinner/Spinner";

const Dashboard = lazy(() => import("@/features/dashboard/Dashboard.page").then(m => ({ default: m.DashboardPage })));
const Expenses = lazy(() => import("@/features/expenses/Expenses.page").then(m => ({ default: m.ExpensesPage })));
const Income = lazy(() => import("@/features/income/Income.page").then(m => ({ default: m.IncomePage })));
const Investments = lazy(() => import("@/features/investments/Investments.page").then(m => ({ default: m.InvestmentsPage })));
const Goals = lazy(() => import("@/features/goals/Goals.page").then(m => ({ default: m.GoalsPage })));
const Budgets = lazy(() => import("@/features/budgets/Budgets.page").then(m => ({ default: m.BudgetsPage })));
const Categories = lazy(() => import("@/features/categories/Categories.page").then(m => ({ default: m.CategoriesPage })));
const Accounts = lazy(() => import("@/features/accounts/Accounts.page").then(m => ({ default: m.AccountsPage })));
const AIInsights = lazy(() => import("@/features/ai-insights/AIInsights.page").then(m => ({ default: m.AIInsightsPage })));
const Subscriptions = lazy(() => import("@/features/subscriptions/Subscriptions.page").then(m => ({ default: m.SubscriptionsPage })));
const Settings = lazy(() => import("@/features/settings/Settings.page").then(m => ({ default: m.SettingsPage })));
const Import = lazy(() => import("@/features/imports/Import.page").then(m => ({ default: m.ImportPage })));

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <Spinner size="lg" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
        <Route path="/expenses" element={<Suspense fallback={<PageLoader />}><Expenses /></Suspense>} />
        <Route path="/income" element={<Suspense fallback={<PageLoader />}><Income /></Suspense>} />
        <Route path="/investments" element={<Suspense fallback={<PageLoader />}><Investments /></Suspense>} />
        <Route path="/goals" element={<Suspense fallback={<PageLoader />}><Goals /></Suspense>} />
        <Route path="/budgets" element={<Suspense fallback={<PageLoader />}><Budgets /></Suspense>} />
        <Route path="/categories" element={<Suspense fallback={<PageLoader />}><Categories /></Suspense>} />
        <Route path="/accounts" element={<Suspense fallback={<PageLoader />}><Accounts /></Suspense>} />
        <Route path="/ai-insights" element={<Suspense fallback={<PageLoader />}><AIInsights /></Suspense>} />
        <Route path="/subscriptions" element={<Suspense fallback={<PageLoader />}><Subscriptions /></Suspense>} />
        <Route path="/import"element={<Suspense fallback={<PageLoader />}><Import /></Suspense>} />
        <Route path="/settings" element={<Suspense fallback={<PageLoader />}><Settings /></Suspense>} />
      </Route>
    </Routes>
  );
}
