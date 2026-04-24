# Graph Report - ./frontend  (2026-04-20)

## Corpus Check
- Corpus is ~25,954 words - fits in a single context window. You may not need a graph.

## Summary
- 287 nodes · 212 edges · 92 communities detected
- Extraction: 86% EXTRACTED · 14% INFERRED · 0% AMBIGUOUS · INFERRED: 30 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Budget Alert & Calculations|Budget Alert & Calculations]]
- [[_COMMUNITY_AI Insights & Date Utilities|AI Insights & Date Utilities]]
- [[_COMMUNITY_Brand Design System|Brand Design System]]
- [[_COMMUNITY_Dashboard Page & Hooks|Dashboard Page & Hooks]]
- [[_COMMUNITY_Categories API|Categories API]]
- [[_COMMUNITY_Expense Form & Hook|Expense Form & Hook]]
- [[_COMMUNITY_Budgets API|Budgets API]]
- [[_COMMUNITY_Expenses API|Expenses API]]
- [[_COMMUNITY_Income Form & Hook|Income Form & Hook]]
- [[_COMMUNITY_Income API|Income API]]
- [[_COMMUNITY_Categories Page Logic|Categories Page Logic]]
- [[_COMMUNITY_Category Grid Interactions|Category Grid Interactions]]
- [[_COMMUNITY_Investment Form & Hook|Investment Form & Hook]]
- [[_COMMUNITY_Investments API|Investments API]]
- [[_COMMUNITY_Goals Page Logic|Goals Page Logic]]
- [[_COMMUNITY_Goal Form & Hook|Goal Form & Hook]]
- [[_COMMUNITY_Goals API|Goals API]]
- [[_COMMUNITY_Expenses Page Logic|Expenses Page Logic]]
- [[_COMMUNITY_Income Page Logic|Income Page Logic]]
- [[_COMMUNITY_Category Form & Hook|Category Form & Hook]]
- [[_COMMUNITY_Chart Data Transformers|Chart Data Transformers]]
- [[_COMMUNITY_AI Insights Hooks|AI Insights Hooks]]
- [[_COMMUNITY_AI Insights API|AI Insights API]]
- [[_COMMUNITY_App Root & Entry|App Root & Entry]]
- [[_COMMUNITY_Expense Charts|Expense Charts]]
- [[_COMMUNITY_Income Charts|Income Charts]]
- [[_COMMUNITY_Summary Bar|Summary Bar]]
- [[_COMMUNITY_Financial Health Score|Financial Health Score]]
- [[_COMMUNITY_Category Budget Card|Category Budget Card]]
- [[_COMMUNITY_Investments Page|Investments Page]]
- [[_COMMUNITY_Main Layout|Main Layout]]
- [[_COMMUNITY_App Routes|App Routes]]
- [[_COMMUNITY_AI Insight Card|AI Insight Card]]
- [[_COMMUNITY_Goal Card Grid|Goal Card Grid]]
- [[_COMMUNITY_Stat Card|Stat Card]]
- [[_COMMUNITY_Dashboard API|Dashboard API]]
- [[_COMMUNITY_Budgets Page|Budgets Page]]
- [[_COMMUNITY_Category Budget Grid|Category Budget Grid]]
- [[_COMMUNITY_Monthly Budget Card|Monthly Budget Card]]
- [[_COMMUNITY_Investment Account Grid|Investment Account Grid]]
- [[_COMMUNITY_Owner Toggle|Owner Toggle]]
- [[_COMMUNITY_Emoji Picker|Emoji Picker]]
- [[_COMMUNITY_Confirm Dialog|Confirm Dialog]]
- [[_COMMUNITY_Category Badge|Category Badge]]
- [[_COMMUNITY_Amount Display|Amount Display]]
- [[_COMMUNITY_Category Picker|Category Picker]]
- [[_COMMUNITY_Progress Bar Atom|Progress Bar Atom]]
- [[_COMMUNITY_Skeleton Atom|Skeleton Atom]]
- [[_COMMUNITY_Spinner Atom|Spinner Atom]]
- [[_COMMUNITY_Avatar Atom|Avatar Atom]]
- [[_COMMUNITY_Badge Atom|Badge Atom]]
- [[_COMMUNITY_Modal Organism|Modal Organism]]
- [[_COMMUNITY_Quick Add FAB|Quick Add FAB]]
- [[_COMMUNITY_Tailwind Config|Tailwind Config]]
- [[_COMMUNITY_ESLint Config|ESLint Config]]
- [[_COMMUNITY_Vite Config|Vite Config]]
- [[_COMMUNITY_PostCSS Config|PostCSS Config]]
- [[_COMMUNITY_Page Header|Page Header]]
- [[_COMMUNITY_App Sidebar|App Sidebar]]
- [[_COMMUNITY_AI Types|AI Types]]
- [[_COMMUNITY_Goal Types|Goal Types]]
- [[_COMMUNITY_Expense Types|Expense Types]]
- [[_COMMUNITY_Expense Table|Expense Table]]
- [[_COMMUNITY_Expense Month Group|Expense Month Group]]
- [[_COMMUNITY_Income Types|Income Types]]
- [[_COMMUNITY_Income Table|Income Table]]
- [[_COMMUNITY_Income Month Group|Income Month Group]]
- [[_COMMUNITY_Dashboard Types|Dashboard Types]]
- [[_COMMUNITY_Income vs Expense Chart|Income vs Expense Chart]]
- [[_COMMUNITY_Expense Donut Chart|Expense Donut Chart]]
- [[_COMMUNITY_Goal Progress Widget|Goal Progress Widget]]
- [[_COMMUNITY_Recent Transactions|Recent Transactions]]
- [[_COMMUNITY_Budget Types|Budget Types]]
- [[_COMMUNITY_Category Types|Category Types]]
- [[_COMMUNITY_Investment Types|Investment Types]]
- [[_COMMUNITY_Portfolio Area Chart|Portfolio Area Chart]]
- [[_COMMUNITY_Investment Account Card|Investment Account Card]]
- [[_COMMUNITY_Alert Banner|Alert Banner]]
- [[_COMMUNITY_Empty State|Empty State]]
- [[_COMMUNITY_Period Selector|Period Selector]]
- [[_COMMUNITY_Input Atom|Input Atom]]
- [[_COMMUNITY_Button Atom|Button Atom]]
- [[_COMMUNITY_Select Atom|Select Atom]]
- [[_COMMUNITY_Query Keys Constants|Query Keys Constants]]
- [[_COMMUNITY_Enums Constants|Enums Constants]]
- [[_COMMUNITY_API Client|API Client]]
- [[_COMMUNITY_Budget Redux Slice|Budget Redux Slice]]
- [[_COMMUNITY_Income Redux Slice|Income Redux Slice]]
- [[_COMMUNITY_Investment Redux Slice|Investment Redux Slice]]
- [[_COMMUNITY_UI Redux Slice|UI Redux Slice]]
- [[_COMMUNITY_Expense Redux Slice|Expense Redux Slice]]
- [[_COMMUNITY_Goal Redux Slice|Goal Redux Slice]]

## God Nodes (most connected - your core abstractions)
1. `Social & UI Icons Sprite Sheet (SVG symbols)` - 6 edges
2. `getLastNMonths()` - 5 edges
3. `Brand Color: Purple (#863bff / #7e14ff)` - 5 edges
4. `GoalCard()` - 4 edges
5. `useExpenseFilters()` - 4 edges
6. `formatCAD()` - 4 edges
7. `currentMonthKey()` - 4 edges
8. `getPeriodRange()` - 4 edges
9. `useAppSelector()` - 4 edges
10. `IncomeForm()` - 3 edges

## Surprising Connections (you probably didn't know these)
- `ESLint TypeScript Type-Aware Config Recommendation` --conceptually_related_to--> `Frontend App Entry Point (main.tsx)`  [INFERRED]
  frontend/README.md → frontend/src/main.tsx
- `Frontend Entry HTML (index.html)` --references--> `App Favicon (SVG lightning-bolt style icon, purple/violet gradient)`  [EXTRACTED]
  frontend/index.html → frontend/public/favicon.svg
- `Frontend Entry HTML (index.html)` --references--> `Frontend App Entry Point (main.tsx)`  [EXTRACTED]
  frontend/index.html → frontend/src/main.tsx
- `Hero Illustration (isometric layered cards, purple accent)` --shares_data_with--> `Brand Color: Purple (#863bff / #7e14ff)`  [INFERRED]
  frontend/src/assets/hero.png → frontend/public/favicon.svg
- `Design Motif: Isometric Layered Cards (hero illustration)` --conceptually_related_to--> `Brand Color: Purple (#863bff / #7e14ff)`  [INFERRED]
  frontend/src/assets/hero.png → frontend/public/favicon.svg

## Hyperedges (group relationships)
- **Frontend Static & Public Assets** — frontend_favicon_svg, frontend_icons_svg, frontend_hero_png [INFERRED 0.90]
- **App Brand Design System (purple palette + isometric motif)** — design_purple_brand_color, design_isometric_card_motif, frontend_favicon_svg, frontend_hero_png [INFERRED 0.80]
- **Social Media Icon Set (Bluesky, Discord, GitHub, X)** — icon_bluesky, icon_discord, icon_github, icon_x [EXTRACTED 1.00]

## Communities

### Community 0 - "Budget Alert & Calculations"
Cohesion: 0.09
Nodes (9): BudgetAlertBanner(), budgetStatus(), progressPct(), requiredMonthlySavings(), formatCAD(), monthsUntil(), GoalCard(), MonthlyBudgetCard() (+1 more)

### Community 1 - "AI Insights & Date Utilities"
Cohesion: 0.16
Nodes (10): handleGenerate(), currentMonthKey(), getLastNMonths(), getPrevMonth(), monthLabel(), recentMonths(), toMonthKey(), MonthPicker() (+2 more)

### Community 2 - "Brand Design System"
Cohesion: 0.14
Nodes (17): Design Motif: Isometric Layered Cards (hero illustration), Brand Color: Purple (#863bff / #7e14ff), ESLint TypeScript Type-Aware Config Recommendation, App Favicon (SVG lightning-bolt style icon, purple/violet gradient), Hero Illustration (isometric layered cards, purple accent), Social & UI Icons Sprite Sheet (SVG symbols), Frontend Entry HTML (index.html), Frontend App Entry Point (main.tsx) (+9 more)

### Community 3 - "Dashboard Page & Hooks"
Cohesion: 0.16
Nodes (7): DashboardPage(), ExpenseFilterBar(), IncomeFilterBar(), useAppDispatch(), useAppSelector(), useDashboard(), useExpenseFilters()

### Community 4 - "Categories API"
Cohesion: 0.25
Nodes (0): 

### Community 5 - "Expense Form & Hook"
Cohesion: 0.29
Nodes (2): ExpenseForm(), useExpensesMutation()

### Community 6 - "Budgets API"
Cohesion: 0.29
Nodes (0): 

### Community 7 - "Expenses API"
Cohesion: 0.33
Nodes (0): 

### Community 8 - "Income Form & Hook"
Cohesion: 0.4
Nodes (3): IncomeForm(), useIncomeMutation(), useIncomeSources()

### Community 9 - "Income API"
Cohesion: 0.33
Nodes (0): 

### Community 10 - "Categories Page Logic"
Cohesion: 0.33
Nodes (0): 

### Community 11 - "Category Grid Interactions"
Cohesion: 0.33
Nodes (0): 

### Community 12 - "Investment Form & Hook"
Cohesion: 0.33
Nodes (2): SnapshotForm(), useInvestmentMutation()

### Community 13 - "Investments API"
Cohesion: 0.33
Nodes (0): 

### Community 14 - "Goals Page Logic"
Cohesion: 0.4
Nodes (0): 

### Community 15 - "Goal Form & Hook"
Cohesion: 0.4
Nodes (2): GoalForm(), useGoalMutation()

### Community 16 - "Goals API"
Cohesion: 0.4
Nodes (0): 

### Community 17 - "Expenses Page Logic"
Cohesion: 0.4
Nodes (0): 

### Community 18 - "Income Page Logic"
Cohesion: 0.4
Nodes (0): 

### Community 19 - "Category Form & Hook"
Cohesion: 0.4
Nodes (2): CategoryForm(), useCategoryMutation()

### Community 20 - "Chart Data Transformers"
Cohesion: 0.4
Nodes (0): 

### Community 21 - "AI Insights Hooks"
Cohesion: 0.5
Nodes (0): 

### Community 22 - "AI Insights API"
Cohesion: 0.5
Nodes (0): 

### Community 23 - "App Root & Entry"
Cohesion: 0.67
Nodes (0): 

### Community 24 - "Expense Charts"
Cohesion: 0.67
Nodes (0): 

### Community 25 - "Income Charts"
Cohesion: 0.67
Nodes (0): 

### Community 26 - "Summary Bar"
Cohesion: 0.67
Nodes (0): 

### Community 27 - "Financial Health Score"
Cohesion: 0.67
Nodes (0): 

### Community 28 - "Category Budget Card"
Cohesion: 0.67
Nodes (0): 

### Community 29 - "Investments Page"
Cohesion: 0.67
Nodes (0): 

### Community 30 - "Main Layout"
Cohesion: 1.0
Nodes (0): 

### Community 31 - "App Routes"
Cohesion: 1.0
Nodes (0): 

### Community 32 - "AI Insight Card"
Cohesion: 1.0
Nodes (0): 

### Community 33 - "Goal Card Grid"
Cohesion: 1.0
Nodes (0): 

### Community 34 - "Stat Card"
Cohesion: 1.0
Nodes (0): 

### Community 35 - "Dashboard API"
Cohesion: 1.0
Nodes (0): 

### Community 36 - "Budgets Page"
Cohesion: 1.0
Nodes (0): 

### Community 37 - "Category Budget Grid"
Cohesion: 1.0
Nodes (0): 

### Community 38 - "Monthly Budget Card"
Cohesion: 1.0
Nodes (0): 

### Community 39 - "Investment Account Grid"
Cohesion: 1.0
Nodes (0): 

### Community 40 - "Owner Toggle"
Cohesion: 1.0
Nodes (0): 

### Community 41 - "Emoji Picker"
Cohesion: 1.0
Nodes (0): 

### Community 42 - "Confirm Dialog"
Cohesion: 1.0
Nodes (0): 

### Community 43 - "Category Badge"
Cohesion: 1.0
Nodes (0): 

### Community 44 - "Amount Display"
Cohesion: 1.0
Nodes (0): 

### Community 45 - "Category Picker"
Cohesion: 1.0
Nodes (0): 

### Community 46 - "Progress Bar Atom"
Cohesion: 1.0
Nodes (0): 

### Community 47 - "Skeleton Atom"
Cohesion: 1.0
Nodes (0): 

### Community 48 - "Spinner Atom"
Cohesion: 1.0
Nodes (0): 

### Community 49 - "Avatar Atom"
Cohesion: 1.0
Nodes (0): 

### Community 50 - "Badge Atom"
Cohesion: 1.0
Nodes (0): 

### Community 51 - "Modal Organism"
Cohesion: 1.0
Nodes (0): 

### Community 52 - "Quick Add FAB"
Cohesion: 1.0
Nodes (0): 

### Community 53 - "Tailwind Config"
Cohesion: 1.0
Nodes (0): 

### Community 54 - "ESLint Config"
Cohesion: 1.0
Nodes (0): 

### Community 55 - "Vite Config"
Cohesion: 1.0
Nodes (0): 

### Community 56 - "PostCSS Config"
Cohesion: 1.0
Nodes (0): 

### Community 57 - "Page Header"
Cohesion: 1.0
Nodes (0): 

### Community 58 - "App Sidebar"
Cohesion: 1.0
Nodes (0): 

### Community 59 - "AI Types"
Cohesion: 1.0
Nodes (0): 

### Community 60 - "Goal Types"
Cohesion: 1.0
Nodes (0): 

### Community 61 - "Expense Types"
Cohesion: 1.0
Nodes (0): 

### Community 62 - "Expense Table"
Cohesion: 1.0
Nodes (0): 

### Community 63 - "Expense Month Group"
Cohesion: 1.0
Nodes (0): 

### Community 64 - "Income Types"
Cohesion: 1.0
Nodes (0): 

### Community 65 - "Income Table"
Cohesion: 1.0
Nodes (0): 

### Community 66 - "Income Month Group"
Cohesion: 1.0
Nodes (0): 

### Community 67 - "Dashboard Types"
Cohesion: 1.0
Nodes (0): 

### Community 68 - "Income vs Expense Chart"
Cohesion: 1.0
Nodes (0): 

### Community 69 - "Expense Donut Chart"
Cohesion: 1.0
Nodes (0): 

### Community 70 - "Goal Progress Widget"
Cohesion: 1.0
Nodes (0): 

### Community 71 - "Recent Transactions"
Cohesion: 1.0
Nodes (0): 

### Community 72 - "Budget Types"
Cohesion: 1.0
Nodes (0): 

### Community 73 - "Category Types"
Cohesion: 1.0
Nodes (0): 

### Community 74 - "Investment Types"
Cohesion: 1.0
Nodes (0): 

### Community 75 - "Portfolio Area Chart"
Cohesion: 1.0
Nodes (0): 

### Community 76 - "Investment Account Card"
Cohesion: 1.0
Nodes (0): 

### Community 77 - "Alert Banner"
Cohesion: 1.0
Nodes (0): 

### Community 78 - "Empty State"
Cohesion: 1.0
Nodes (0): 

### Community 79 - "Period Selector"
Cohesion: 1.0
Nodes (0): 

### Community 80 - "Input Atom"
Cohesion: 1.0
Nodes (0): 

### Community 81 - "Button Atom"
Cohesion: 1.0
Nodes (0): 

### Community 82 - "Select Atom"
Cohesion: 1.0
Nodes (0): 

### Community 83 - "Query Keys Constants"
Cohesion: 1.0
Nodes (0): 

### Community 84 - "Enums Constants"
Cohesion: 1.0
Nodes (0): 

### Community 85 - "API Client"
Cohesion: 1.0
Nodes (0): 

### Community 86 - "Budget Redux Slice"
Cohesion: 1.0
Nodes (0): 

### Community 87 - "Income Redux Slice"
Cohesion: 1.0
Nodes (0): 

### Community 88 - "Investment Redux Slice"
Cohesion: 1.0
Nodes (0): 

### Community 89 - "UI Redux Slice"
Cohesion: 1.0
Nodes (0): 

### Community 90 - "Expense Redux Slice"
Cohesion: 1.0
Nodes (0): 

### Community 91 - "Goal Redux Slice"
Cohesion: 1.0
Nodes (0): 

## Knowledge Gaps
- **4 isolated node(s):** `Bluesky Social Icon Symbol`, `Discord Social Icon Symbol`, `GitHub Icon Symbol`, `X (Twitter) Icon Symbol`
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Main Layout`** (2 nodes): `MainLayout.tsx`, `MainLayout()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `App Routes`** (2 nodes): `PageLoader()`, `AppRoutes.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `AI Insight Card`** (2 nodes): `InsightCard.tsx`, `InsightCard()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Goal Card Grid`** (2 nodes): `GoalCardGrid.tsx`, `GoalCardGrid()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Stat Card`** (2 nodes): `StatCard.tsx`, `AnimatedValue()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Dashboard API`** (2 nodes): `getDashboardSummary()`, `dashboard.api.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Budgets Page`** (2 nodes): `fetchCategories()`, `Budgets.page.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Category Budget Grid`** (2 nodes): `handleSave()`, `CategoryBudgetGrid.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Monthly Budget Card`** (2 nodes): `MonthlyBudgetCard.tsx`, `handleSave()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Investment Account Grid`** (2 nodes): `AccountCardGrid()`, `AccountCardGrid.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Owner Toggle`** (2 nodes): `OwnerToggle.tsx`, `OwnerToggle()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Emoji Picker`** (2 nodes): `EmojiPicker()`, `EmojiPicker.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Confirm Dialog`** (2 nodes): `ConfirmDialog()`, `ConfirmDialog.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Category Badge`** (2 nodes): `CategoryBadge()`, `CategoryBadge.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Amount Display`** (2 nodes): `AmountDisplay()`, `AmountDisplay.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Category Picker`** (2 nodes): `CategoryPicker()`, `CategoryPicker.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Progress Bar Atom`** (2 nodes): `Progress.tsx`, `Progress()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Skeleton Atom`** (2 nodes): `Skeleton.tsx`, `Skeleton()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Spinner Atom`** (2 nodes): `Spinner.tsx`, `Spinner()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Avatar Atom`** (2 nodes): `Avatar()`, `Avatar.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Badge Atom`** (2 nodes): `Badge()`, `Badge.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Modal Organism`** (2 nodes): `Modal.tsx`, `handler()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Quick Add FAB`** (2 nodes): `QuickAddFAB.tsx`, `handleAction()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Tailwind Config`** (1 nodes): `tailwind.config.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `ESLint Config`** (1 nodes): `eslint.config.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Vite Config`** (1 nodes): `vite.config.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `PostCSS Config`** (1 nodes): `postcss.config.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Page Header`** (1 nodes): `PageHeader.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `App Sidebar`** (1 nodes): `AppSidebar.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `AI Types`** (1 nodes): `ai.types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Goal Types`** (1 nodes): `goal.types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Expense Types`** (1 nodes): `expense.types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Expense Table`** (1 nodes): `ExpenseTable.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Expense Month Group`** (1 nodes): `ExpenseMonthGroup.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Income Types`** (1 nodes): `income.types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Income Table`** (1 nodes): `IncomeTable.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Income Month Group`** (1 nodes): `IncomeMonthGroup.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Dashboard Types`** (1 nodes): `dashboard.types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Income vs Expense Chart`** (1 nodes): `IncomeVsExpenseChart.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Expense Donut Chart`** (1 nodes): `ExpenseDonutChart.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Goal Progress Widget`** (1 nodes): `GoalProgressWidget.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Recent Transactions`** (1 nodes): `RecentTransactions.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Budget Types`** (1 nodes): `budget.types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Category Types`** (1 nodes): `category.types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Investment Types`** (1 nodes): `investment.types.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Portfolio Area Chart`** (1 nodes): `PortfolioAreaChart.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Investment Account Card`** (1 nodes): `AccountCard.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Alert Banner`** (1 nodes): `AlertBanner.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Empty State`** (1 nodes): `EmptyState.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Period Selector`** (1 nodes): `PeriodSelector.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Input Atom`** (1 nodes): `Input.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Button Atom`** (1 nodes): `Button.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Select Atom`** (1 nodes): `Select.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Query Keys Constants`** (1 nodes): `queryKeys.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Enums Constants`** (1 nodes): `enums.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `API Client`** (1 nodes): `client.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Budget Redux Slice`** (1 nodes): `budgetSlice.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Income Redux Slice`** (1 nodes): `incomeSlice.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Investment Redux Slice`** (1 nodes): `investmentSlice.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `UI Redux Slice`** (1 nodes): `uiSlice.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Expense Redux Slice`** (1 nodes): `expenseSlice.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Goal Redux Slice`** (1 nodes): `goalSlice.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `monthsUntil()` connect `Budget Alert & Calculations` to `AI Insights & Date Utilities`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Brand Color: Purple (#863bff / #7e14ff)` (e.g. with `Hero Illustration (isometric layered cards, purple accent)` and `Design Motif: Isometric Layered Cards (hero illustration)`) actually correct?**
  _`Brand Color: Purple (#863bff / #7e14ff)` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Are the 3 inferred relationships involving `GoalCard()` (e.g. with `progressPct()` and `requiredMonthlySavings()`) actually correct?**
  _`GoalCard()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Are the 3 inferred relationships involving `useExpenseFilters()` (e.g. with `ExpenseFilterBar()` and `useAppDispatch()`) actually correct?**
  _`useExpenseFilters()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Bluesky Social Icon Symbol`, `Discord Social Icon Symbol`, `GitHub Icon Symbol` to the rest of the system?**
  _4 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Budget Alert & Calculations` be split into smaller, more focused modules?**
  _Cohesion score 0.09 - nodes in this community are weakly interconnected._
- **Should `Brand Design System` be split into smaller, more focused modules?**
  _Cohesion score 0.14 - nodes in this community are weakly interconnected._