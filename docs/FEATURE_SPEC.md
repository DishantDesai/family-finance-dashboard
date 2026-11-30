# Feature Spec — Dashboard Roadmap

Source of truth for progress on the 19 brainstormed features (+2 flagged, not scheduled). Sequencing rationale lives in the approved plan; this file tracks execution at the subtask level. Checkboxes are the durable record — flipped `[ ]` → `[x]` as work lands, not just noted elsewhere.

Design principle carried through every phase: only a small, fixed set of cards are visible on the dashboard by default. Everything new is zero-footprint (invoked), a tiny ambient element, an opt-in widget, or a separate page. Nothing after Phase 0 increases the *default* visual footprint.

Reusability goal (not being built yet, but architecture should stay cheap to keep generic): eventual white-label/sellable version of this dashboard. Monetization itself out of scope for now.

---

## Phase 0 — Foundation

### [x] 1. Bento grid + widget picker + drag-to-reorder shell
Dependencies: none. Blocks: all of Phase 2 (opt-in widgets need this shell to opt into).
Reuse: none exists yet — `Dashboard.page.tsx` is currently a hardcoded flex/grid stack (no widget array, no map-over-config rendering). `@dnd-kit` recommended over `framer-motion` `Reorder` (2D grid, not just list reorder).
Acceptance criteria: dashboard renders a small default set of cards; a "customize" affordance lets the user add/remove/reorder cards from a picker; layout persists across refresh (localStorage first).

- [x] Install `@dnd-kit/core` + `@dnd-kit/sortable` (+ `@dnd-kit/utilities`)
- [x] Define a `WidgetItem` type (id, title, size, node) — `frontend/src/shared/organisms/WidgetGrid/types.ts`. NarrativeBanner kept outside the grid (always full-width, not draggable); the other 8 cards (FinancialHealthCard, KPI stat pills, ExpenseBreakdownCard, GoalsCard, IncomeSourcesCard, InvestmentAccountsCard, TrendChartCard, InsightsCard) are widget items.
- [x] Build `WidgetGrid` container component driving layout from a `WidgetItem[]` array instead of hardcoded JSX — `frontend/src/shared/organisms/WidgetGrid/WidgetGrid.tsx`
- [x] Migrate `Dashboard.page.tsx`'s existing hardcoded layout into the default widget array — same 8 cards, same order, now in a uniform 2-col responsive grid instead of the old asymmetric 340px-sidebar layout (an intentional, minor layout simplification to support reordering — noted, not a defect)
- [x] Build drag-to-reorder interaction via `@dnd-kit` (`SortableWidget.tsx`, `DndContext`/`SortableContext` in `WidgetGrid.tsx`)
- [x] Build "customize"/widget-picker UI (`WidgetPicker.tsx` — add/remove cards from the visible set, "Reset to default layout" action)
- [x] Persist layout (visible widgets + order) to `localStorage`, load on mount (`useWidgetLayout.ts`, key `dashboard-widget-layout-v1`)
- [x] **Backend persistence (added after initial build, per follow-up requirement):** layout now also syncs to the server, so opening the app in a new browser restores the saved layout instead of resetting to defaults. `backend/src/models/WidgetLayout.ts` (keyed by `gridKey`, not a fixed singleton, so more grids can reuse this later), `backend/src/handlers/widgetLayout.ts` (`getLayout`/`setLayout`/`resetLayout`), routes in `serverless.yml`: `GET|PUT|DELETE /widget-layout/{gridKey}`. Frontend: `widgetLayout.api.ts`, `useWidgetLayout.ts` hydrates from the server on mount (localStorage is just the pre-hydration fast-path cache), pushes every layout change to the server once hydrated, and `resetLayout()` now also calls `DELETE /widget-layout/{gridKey}` — mirrors the UI's own reset action server-side, matching the requirement that a reset should exist on the backend the same way it exists on the UI.
- [x] Verify: `tsc -b --noEmit` clean on both frontend and backend (no new errors vs. pre-existing baseline confirmed via `git stash` diff); backend endpoints exercised end-to-end via curl — confirmed `GET` returns `null` when unset, `PUT` saves, `GET` returns the saved layout, `DELETE` resets, subsequent `GET` returns `null` again. Browser screenshot verification skipped — `chromium-cli` unavailable in this environment; recommend a manual check (drag reorder, refresh persistence, open in a second browser and confirm layout follows, add/remove via picker) next time the app is opened in a browser.

### [x] 2. Theming token architecture
Dependencies: none. Scope: architecture only — new components consume tokens from here on; the existing 1,363 raw Tailwind-class usages / 26 hex-literal files are explicitly NOT migrated now (see item 21, Phase 5).
Reuse: `frontend/src/index.css` `:root` vars exist but are currently dead (unused anywhere). `tailwind.config.js` `colors.brand.*` are hardcoded hex duplicates, also unused.

- [x] Expand `:root` in `index.css` to a full semantic token set: brand/accent (+ new `accent-hover`), surface tiers (`surface`/`surface-raised`/`surface-sunken`), border tiers (`border`/`border-strong`), text tiers (`text-primary`/`text-secondary`/`text-muted`) — beyond the original 5 brand colors
- [x] Add a dark-mode override block — `.dark` class selector (paired with `darkMode: "class"` in `tailwind.config.js`), not wired to a toggle yet (out of scope for this step)
- [x] Wire `tailwind.config.js` `colors.brand.*` to reference `var(--color-*)` instead of literal hex, plus new `surface.*`/`border.*`/`content.*` color groups also backed by tokens (`content` used for text since `text` is a reserved Tailwind key). Note: tokens are stored as hex, so these utilities don't support Tailwind's `/opacity` modifier syntax (e.g. `bg-brand-accent/50`) — acceptable trade-off for the architecture step; would need switching to space-separated RGB channel storage to support that later.
- [x] Document the token set (comment block in `index.css` explaining intent + pointing at item 21 for the migration follow-up)
- [x] Verify: fetched compiled CSS from the dev server directly (`curl .../src/index.css`) and confirmed all new `--color-*` vars present in `:root` and the `.dark` override block. **Gotcha found & fixed:** Tailwind's content scanner purges any hand-authored `@layer` class rule not literally referenced in scanned `.tsx` files — `.dark {}` was silently stripped since no toggle exists yet to reference the `dark` class. Fixed with `safelist: ["dark"]` in `tailwind.config.js`. Confirmed present after fix + full dev-server restart (Tailwind config changes need a restart, not just HMR). `tsc -b --noEmit` clean on both frontend/backend.

### [x] 3. Command palette (⌘K)
Dependencies: none. Zero default footprint.
Reuse: `frontend/src/lib/context/QuickAddContext.tsx` + `useRegisterQuickAdd` pattern (register/unregister-on-unmount via `useEffect`), generalized from a single-slot to a keyed `Map<id, Command>` registry. Mount point: `frontend/src/layout/MainLayout.tsx`, alongside existing `QuickAddProvider`.

- [x] Build `CommandPaletteContext` with keyed registry (`registerCommand(command)` / `unregisterCommand(id)`) — `frontend/src/lib/context/CommandPaletteContext.tsx`. ⌘K/Ctrl+K toggle and Escape-close are handled centrally here via a `window` keydown listener, so they work from any route without each page wiring anything.
- [x] Build `useRegisterCommand` hook mirroring `useRegisterQuickAdd`'s effect-based lifecycle (same file)
- [x] Build `CommandPalette` overlay UI — `frontend/src/shared/organisms/CommandPalette/CommandPalette.tsx`. Search/filter (label + section + keywords substring match), arrow-key nav, Enter to run, click-to-run, backdrop-click to close. Note: the dialog's `query`/`activeIndex` state lives in an inner `CommandPaletteDialog` component that only mounts while `open` is true, so state resets naturally on every open — avoided a "reset state in an effect" anti-pattern (`eslint-plugin-react-hooks`'s `set-state-in-effect` rule flagged the first draft; this restructuring fixed it cleanly rather than suppressing the lint rule).
- [x] Mount `CommandPaletteProvider` + `<CommandPalette />` in `MainLayout.tsx`, plus a new `GlobalCommands.tsx` (mounted once inside the provider) that registers the baseline command set in a single batched effect
- [x] Register a first batch of global commands: 8 "Go to <page>" commands (mirroring `AppSidebar`'s nav list) + 3 "Add Expense/Income/Goal" commands (mirroring `QuickAddFAB`'s actions) — `frontend/src/layout/GlobalCommands.tsx`. Individual pages can register more via `useRegisterCommand` the same way, later.
- [x] Verify: `tsc -b --noEmit` clean on frontend/backend; `eslint` clean on all new/touched files (fixed 2 real lint errors along the way — see above); confirmed dev server still serves the app with no console/build errors after wiring the provider into `MainLayout.tsx`. Interactive keyboard verification (opening with ⌘K, arrow-nav, Enter) not done in-browser — `chromium-cli` unavailable in this environment; recommend a quick manual check next time the app is open.

---

## Phase 1 — Quick wins

### [x] 4. Config-driven copy audit
Dependencies: none.
Reuse: none — copy-only change.

- [x] Replaced "Family Finance" sidebar title → "Finance" (`AppSidebar.tsx`)
- [x] Replaced family-specific subtitle copy: Goals ("Track your financial goals"), Expenses ("Track your income and expenses"), Income ("Track all your income sources"), Dashboard ("Your financial overview")
- [x] Fixed a duplicated/malformed doc comment in `queryKeys.ts` while touching its "family finance dashboard" wording (unrelated pre-existing copy-paste bug, trivial adjacent fix)
- [x] Swept for remaining hits — **intentionally left untouched, not missed:**
  - `OwnerFilter`/`OWNERS` literal type unions (`"Family"|"Dishant"|"Jhanvi"`, ~7 files) — this is the real structural reusability blocker, already scoped as item 19 (Phase 5), not a copy fix
  - **"Family Support"** (`Expenses.page.tsx`) — turned out to be a seeded expense *category* wired into backend budget-exclusion math, AI prompt building, and aggregation pipelines that string-match on `"Family Support"` literally (`backend/src/handlers/expenses.ts`, `ai.ts`, `utils/aiPrompt.ts`, `config/constants.ts`). This is a domain feature (support payments to extended family), not incidental branding text — renaming it is a backend-touching change that belongs with item 19, not this pass.
- [x] Verify: `tsc -b --noEmit` and `eslint` clean on all touched files

### [x] 5. Financial weather widget
Dependencies: none.
Reuse: `gradeFor()` / `savingsRateOf()` in `backend/src/handlers/dashboard.ts` already compute the health grade shown in `FinancialHealthCard` — reused directly, no new scoring logic. Frontend reuses the existing `useDashboard(month)` hook (React Query caches/shares the fetch with the Dashboard page itself, no duplicate network calls).

- [x] Small ambient icon component — `frontend/src/shared/organisms/FinancialWeather/FinancialWeather.tsx`. Maps `HealthGrade` A–F → Sun/CloudSun/Cloud/CloudRain/CloudLightning (lucide-react), colored, with a title/aria-label tooltip ("Financial health: B · Good"). Renders nothing while loading/on error — no layout shift, no misleading default state.
- [x] Mounted in `AppSidebar.tsx`'s logo header row (persistent across all routes, not per-page)
- [x] Verify: `tsc -b --noEmit` and `eslint` clean; confirmed via curl against the live backend that current month's grade (`B`) flows correctly into the icon mapping

### [x] 6. Bill due countdown ring
Dependencies: none.
Reuse: `RecurringExpenses.tsx`'s existing "days until due" derivation from `Expense.recurringDay` (1–28) — mirrored the same client-side calc pattern, no backend change.

- [x] Small radial SVG countdown component — `frontend/src/features/expenses/components/atoms/BillCountdownRing.tsx`. Fill grows and color escalates (indigo → amber ≤7 days → rose ≤2 days) as the due date approaches; center shows days remaining.
- [x] Wired into `RecurringExpenses.tsx`'s `RecurringCard` — shown next to the existing ordinal-day badge, only when the bill hasn't already posted this month (`!alreadyPostedThisMonth`)
- [x] Added `getDaysUntilDue()` helper alongside the existing `postDate` calc, handling month wraparound (if the recurring day already passed this month, counts down to next month's occurrence)
- [x] Verify: `tsc -b --noEmit` and `eslint` clean; verified the day-count math with node against 4 edge cases (same day, future day, already-passed day mid-month, month-end wraparound in a 28-day February) — all correct

### [x] 7. Magazine/journal transaction view
Dependencies: none.
Reuse: extended `TransactionView` union (`"all"|"income"|"expense"|"journal"`) in `TransactionMonthGroup.tsx`; added entry to `TransactionViewToggle.tsx`'s `VIEWS` array (grid-cols-3 → grid-cols-4); rendered a new sibling component at page level — `TransactionMonthGroup`/`ExpenseTable` stay completely untouched.

- [x] Added `"journal"` to `TransactionView` type
- [x] Added 4th toggle entry (violet accent) + `grid-cols-4` in `TransactionViewToggle.tsx`; extended the `counts` prop type with an optional `journal` key
- [x] Built `TransactionFeed.tsx` — day-grouped vertical timeline/journal feed (not a re-skinned table): each date section shows a one-line net-total summary, each transaction is a spacious card with a timeline dot/spine, notes rendered as a pull-quote, same edit/delete affordances as the table view. Expenses and income are merged chronologically within each day — that's the mode's actual differentiator from the existing 3-way all/income/expense toggle, which is why it doesn't take a `view` sub-filter itself (upstream filters already scope what it receives).
- [x] **Day commentary (added after initial build, per follow-up — was in the original brainstormed spec for this view but missed in the first pass):** deterministic "biggest expense today" callout, no AI. `buildDayCommentary()` computes a typical-expense baseline from the currently-loaded month's expenses, then flags a day's single biggest expense when it clears both a relative bar (≥1.75× typical) and an absolute floor (≥$50) — avoids flagging trivial amounts just because they're proportionally large. Rendered as an amber callout below the day header, only on days that actually have a standout expense.
- [x] Wired conditional render in `Expenses.page.tsx`: `view === "journal"` → `TransactionFeed`, else existing `TransactionMonthGroup` (unchanged code path)
- [x] Verify: `tsc -b --noEmit` and `eslint` clean (fixed one unused-import lint error); confirmed dev server still serves `/expenses` with no build errors after wiring. Visual confirmation of the journal layout itself not done in-browser — `chromium-cli` unavailable in this environment; recommend a quick manual look next time the app is open.

---

## Phase 2 — Opt-in dashboard widgets

Dependencies: Phase 0 item 1 (bento shell) — done, so all four of these become entries in `Dashboard.page.tsx`'s widget items array (`frontend/src/features/dashboard/Dashboard.page.tsx`), same pattern as the 8 existing widgets, opt-in via the picker, not part of the default set unless explicitly added there.

### [x] 8. Sankey money-flow diagram
Goal: animated income → categories → savings/deficit flow visualization, opt-in bento widget.
Reuse: `recharts` v3.8.1 (already a project dependency) ships a `<Sankey>` component — no new package install needed. Data comes entirely from the existing `DashboardSummary` (`incomeSources[]`, `expenseBreakdown[]`, `kpis.cashFlow`) — no new backend endpoint.
Shape: 3-layer flow — `[income sources]` → single `"Income"` hub node → `[expense categories + Savings-or-Deficit node]`.

- [x] Data-shaping function `buildMoneyFlowSankeyData()` — `frontend/src/features/dashboard/utils/sankeyData.ts`. Deficit months model the shortfall as a synthetic *inflow* node (not a negative-width outflow, which Sankey can't render) so flow conservation holds exactly in both directions — verified algebraically against real backend data: `expenseBreakdown` and `kpis.totalExpenses` are built from the exact same aggregation in `backend/src/handlers/dashboard.ts` (`curCatMap`/`expenseCurrentByCat`), so `sum(expenseBreakdown.actual) === totalExpenses` always holds, which is what makes the conservation math exact rather than approximate.
- [x] Built `MoneyFlowSankeyCard.tsx` — custom node/link renderers (`FlowNodeShape`/`FlowLinkShape`) colored by category/source color, labels + amounts outside the flow bars
- [x] Registered as an opt-in widget item (`money-flow-sankey`) in `Dashboard.page.tsx`'s items array
- [x] Handled edge cases: zero income + zero expenses → `EmptyState` fallback (returns `null` from the data-shaping function, checked explicitly); zero-income deficit month (shortfall would be meaningless without income to contrast against) — skipped
- [x] **Found and fixed a design gap while wiring this in:** `useWidgetLayout`'s `mergeLayout` defaulted *every* newly-added widget to `visible: true`, which would have silently grown the default dashboard every time a new opt-in widget shipped — directly contradicting the "nothing after Phase 0 increases default footprint" principle. Added a `defaultVisible?: boolean` field to `WidgetItem` (defaults to `true` for backward compatibility with the existing 8 widgets); the Sankey card is the first to pass `defaultVisible: false`, so it only shows up via the widget picker.
- [x] Verify: `tsc -b --noEmit` and `eslint` clean; confirmed real backend data across 7 months (both surplus e.g. 2026-06 and deficit e.g. 2026-05 cases exist in the dataset) and manually verified the conservation math; confirmed dev server serves `/` with no runtime errors after wiring

### [x] 9. Net worth timeline
Goal: net worth over time with milestone markers, opt-in widget.
Reuse: `trendData.months[]`/`trendData.netWorth[]` already in `DashboardSummary` (6-month rolling window) — no new backend work for the line itself. Note: `TrendChartCard.tsx` already has a "Net Worth" tab showing this same line without markers — this widget is deliberately standalone/always-visible-when-added rather than folded into that tab switcher, since milestone annotation is the actual point of the brainstormed feature.
Scope note on "milestones": there's no historical goal-completion tracking in the backend (only current snapshot progress), so a milestone marker means a goal's `targetDate` falling within the displayed window (a deadline marker), not "goal achieved on this date" — that data doesn't exist to plot honestly.

- [x] Built `NetWorthTimelineCard.tsx` using recharts `AreaChart` over `trendData.months`/`trendData.netWorth` (same gradient/tooltip visual language as `TrendChartCard`, for consistency)
- [x] Overlaid `ReferenceDot` markers for any `goalsSummary[].targetDate` whose month falls within the displayed 6-month range
- [x] Registered as an opt-in widget item (`net-worth-timeline`, `defaultVisible: false`)
- [x] Verify: `tsc -b --noEmit`/`eslint` clean; checked real data — current goals' target dates (2027, 2029) fall outside the current 6-month window (Jan–Jun 2026), so no markers render today, confirming the "quiet by default" behavior is working as designed rather than being untested dead code

### [x] 10. Net worth "x-ray"
Goal: click net worth number, animated breakdown.
**Scope correction from the original brainstorm:** researched the backend's `netWorthAt()` (`backend/src/handlers/dashboard.ts`) — net worth is composed *entirely* of `PortfolioAccount` balance snapshots. There is no liability/debt tracking anywhere in this app. So "asset/liability breakdown" isn't representable honestly — this became a **breakdown by investment account type**. Further scope refinement during implementation: `InvestmentAccountItem.type` only has 3 values (`"registered" | "gic" | "savings"` — not per-subtype TFSA/RRSP/FHSA, which the backend doesn't expose in this payload), so the breakdown groups at that granularity, labeled "Registered (TFSA/RRSP/FHSA)" / "GICs" / "Savings" rather than promising subtype-level detail that isn't in the data.

- [x] Grouped `investmentAccounts[]` by `type`, computed per-type totals + % of net worth — `NetWorthXrayCard.tsx`
- [x] Built `NetWorthXrayCard.tsx` — collapsed state shows the net worth total; click expands into an animated per-type breakdown (stacked bar + list) via framer-motion height/opacity animation
- [x] Registered as an opt-in widget item (`net-worth-xray`, `defaultVisible: false`)
- [x] Verify: `tsc -b --noEmit`/`eslint` clean; cross-checked against real backend data (2026-06) — sum of `investmentAccounts[].latestBalance` ($90,344.36) matches `kpis.netWorth` ($90,344.36) exactly, and the dataset has both `registered` and `gic` types present, so the breakdown is exercised with a genuine multi-slice case, not a degenerate single-type one

### [x] 11. "This month vs your best month"
Goal: compare current month's cash flow to the best historical month.
Reuse: mirrors the per-month aggregation pattern already used in `backend/src/handlers/dashboard.ts` (`Income`/`Expense` models already imported there) rather than `budgets.ts` — "best month" is a cash-flow (income − expenses) comparison, not a budget-adherence one, so it needs both collections, not just `Expense`. New handler, unbounded (no 36-month cap like `getTrend`/`getOverspend`).
**Correction made during implementation:** the spec originally planned to exclude `excludeFromTotals` categories from the expense side. Checked `getSummary`'s own `kpis.cashFlow` first and found it does **not** exclude those categories (`totalExpenses` sums every `Expense` doc for the month, no filtering) — so excluding them here would have made "this month" and "best month" silently use different, incomparable definitions of cash flow. Used the same inclusion rule as `kpis.cashFlow` instead, so the two numbers are directly comparable.

- [x] New backend handler `getBestMonth` in `backend/src/handlers/dashboard.ts`: aggregates `Income` and `Expense` grouped by `month` (all-time, unbounded, no `excludeFromTotals` filtering — see correction above), computes `cashFlow = income − expenses` per month, returns the max-cashFlow month excluding the requested month + that month's own cashFlow
- [x] Route: `GET /dashboard/best-month` in `serverless.yml`
- [x] Frontend: `getBestMonth` API function (`dashboard.api.ts`) + `useBestMonth` hook (`useDashboard.ts`, mirrors `useDashboard`'s pattern) + `BestMonthResult` type + query key
- [x] Built `BestMonthCompareCard.tsx` — self-fetching widget (takes just `month`, fetches its own comparison data), current vs. best side-by-side, "new personal best" vs. "X away from your best" delta framing — rivalry against your own history, not a judgmental one
- [x] Registered as an opt-in widget item (`best-month-compare`, `defaultVisible: false`)
- [x] Verify: `tsc -b --noEmit` clean on both frontend/backend; curled the new endpoint directly — for `month=2026-06` it correctly returned `best: 2026-04` ($6,600.35 cash flow), which matches the actual highest value across all 7 months of real data sampled manually beforehand; confirmed dev server serves `/` with no errors after wiring

---

## Phase 3 — New modules (real backend design work)

Stub only — expand before starting.

### 12. Streaks & milestones
Goal: track budget-adherence streaks across months.
Reuse note: nothing currently persists per-month performance — needs a new `MonthlySnapshot`-style collection (on-demand compute-and-cache when a month closes, or backfill job). Blocks #13.

### 13. Pet/plant game
Goal: visual pet/plant whose health reflects budget streak from #12. Sequenced after #12 — the pet's health IS the streak.

### 14. Cash-flow forecast
Goal: project account balances forward from known recurring income/expenses.

### 15. What-if sandbox
Goal: sliders recompute goal timelines live. Shares forecast's math engine (#14); reuses existing `computeGoalProjection()`.

---

## Phase 4 — Capstone / output

Stub only — expand before starting.

### 16. Story-mode monthly recap
Goal: swipeable Wrapped-style monthly summary cards, pulling from expenses/income/budgets/goals/streaks.

### 17. One-click PDF/shareable report
Goal: export utility invoked from dashboard/recap, not its own page.

---

## Phase 5 — Invasive cross-cutting polish

Stub only — expand before starting. Biggest blast radius, done last.

### 18. Keyboard-first data entry mode
Goal: rapid keyboard-only transaction logging across expense/income forms.

### 19. Owner-model generalization
Goal: replace hardcoded `OwnerFilter = "Family"|"Dishant"|"Jhanvi"` union (duplicated across ~7 files: `enums.ts`, `Dashboard.page.tsx`, `Investments.page.tsx`, `PortfolioGrowthChart.tsx`, `CashSection.tsx`, `TotalSavingsBanner.tsx`, `RegisteredAccountsSection.tsx`, `investment.types.ts`) with a data-driven household-members concept.
Related finding (from item 4's copy audit): the "Family Support" expense category is also hardcoded by literal string match across backend budget-exclusion math, AI prompt building, and aggregation (`backend/src/handlers/expenses.ts`, `ai.ts`, `utils/aiPrompt.ts`, `config/constants.ts`). A true white-label pass should make "categories excluded from budget tracking" a configurable property on the category itself, not a hardcoded name match — worth folding into this item's scope when it's planned in detail.

### 20. Multi-currency/travel mode
Goal: schema change touching `Expense`, `Income`, `Investment`, `Account` models for foreign-currency support.

### 21. Full theming migration
Goal: finish converting the 1,363 raw Tailwind-class usages + 26 hex-literal files to semantic tokens established in item 2.

---

### [x] 22. Statement import + review
Goal: user uploads a credit card/bank statement (CSV, Excel, or PDF) and gets transactions created without typing each one manually. Statements never carry the app's required fields (`categoryId`, `owner`, income-vs-expense type), so a raw import-and-create would produce broken records — instead the file is parsed into staged draft rows, the user fills in only what's missing in one review screen, then commits.
Added out of original sequence (Phase 3 was stub-only) — full spec written and implementation started same session it was requested, per user ask.
Reuse: `xlsx` (already a dependency in `scripts/package.json`, used in `scripts/migrate.ts` via `XLSX.readFile`/`XLSX.utils.sheet_to_json`; also reads CSV through the same API) for CSV/Excel parsing. New dependency `pdf-parse` for PDF text extraction. New dependency `zod` for the new endpoints' validation (project has no validation lib today — existing handlers rely on Mongoose `required`/`match` only; per CLAUDE.md, net-new endpoints get Zod, not a retrofit of old ones). `CategoryPicker`/`AccountPicker` (`frontend/src/shared/molecules/CategoryPicker`, `frontend/src/features/expenses/components/organisms/AccountPicker.tsx`) reused as review-table cell controls.
Transport: no multipart/binary upload exists in this repo (`serverless.yml` uses `httpApi`, no `binaryMediaTypes`; `parseBody()` just does `JSON.parse`) — file goes up as base64 inside a JSON body, capped at 5MB raw client-side to stay under httpApi's 10MB payload limit and the 29s Lambda timeout.
Format handling: CSV/Excel are tabular but bank column names vary, so there's a column-mapping step (auto-detected by header keyword match; falls back to a manual mapping UI when detection is incomplete). PDF has no structured columns — line-based regex heuristics extract candidate rows, always flagged lower-confidence, never auto-committed without review.
Non-goals for this pass: no merchant-memory/auto-categorization (learned "Starbucks → Dining" suggestions), no OFX/QFX parsing, no editing already-committed imports from this screen.
**Follow-up fix (same session, caught by user review of the type-inference logic):** the sign-based expense/income heuristic (negative amount = income) misclassifies credit card balance payments — a "PAYMENT - THANK YOU" line is money moving from the linked bank account to pay down the card, not new income. Added `isLikelyCardPayment()` in `backend/src/utils/importParsing.ts` — a phrase-based regex (`autopay`, `payment ... thank you`, `online/web/mobile/bill/direct debit payment`, `balance transfer`, etc., deliberately not bare "payment" since that also matches legitimate income like "PAYMENT FROM CLIENT") that flags a new `likelyTransfer` field on rows inferred as income. Flagged rows default to `status: "skipped"` at parse time (`imports.ts`'s `toStagedRows`) instead of `"pending"`, so they're never silently committed as income — the review table (`ImportReviewTable.tsx`) highlights them with an amber background and an explicit "looks like a card payment, not income — excluded by default" note, and the user can still un-skip + reclassify if it genuinely was income. Verified against a synthetic statement mixing a real expense, two card-payment phrasings, and a legitimate "PAYPAL TRANSFER FROM CLIENT" income line — only the two card payments were flagged/skipped, the legitimate transfer-worded income was left untouched.

- [x] Backend: `ImportBatch` model (`backend/src/models/ImportBatch.ts`) — one doc per upload, embedded `rows[]` (status/confidence/possibleDuplicateOf per row), `rawHeaders`/`rawSampleRows`/`columnMapping` for the mapping step
- [x] Backend: `imports.ts` handler — `POST /imports` (upload+parse+duplicate-check), `PUT /imports/:id/mapping` (CSV/Excel remap, resends the file alongside the mapping since only a 5-row preview is persisted), `GET /imports/:id`, `PATCH /imports/:id/rows/:rowId` (edit/skip a row), `POST /imports/:id/commit` (bulk-create real `Expense`/`Income` docs via `insertMany`, mirrors `scripts/migrate.ts`'s bulk-load pattern), `GET /imports`, `DELETE /imports/:id`
- [x] Backend: routes wired in `serverless.yml`; `xlsx`/`pdf-parse`/`zod` added to `backend/package.json`
- [x] Frontend: `frontend/src/features/imports/` module — `Import.page.tsx`, `api/imports.api.ts`, `hooks/useImports.ts` (invalidates expense/income/dashboard query keys on commit)
- [x] Frontend: `StatementUploadDropzone.tsx` (new — no file-upload UI existed anywhere in the repo before this)
- [x] Frontend: `ColumnMappingPanel.tsx` (conditional, only when auto-detection is incomplete)
- [x] Frontend: `ImportReviewTable.tsx` — editable rows (owner/category/type/account/notes), possible-duplicate badges, per-row skip, commit action. Account and notes were on the model/PATCH endpoint from the start but not exposed in the UI until a follow-up pass — Account is a `Select` (pre-filled from the batch-level account when set, still overridable per row for mixed statements); Notes is a plain text `Input` with local state committed via `onBlur` (not per-keystroke, to avoid a PATCH per character).
- [x] Route `/import` + nav entry (`AppRoutes.tsx`, `AppSidebar.tsx`)
- [x] **Second follow-up fix (same session): overlapping statement cycles across multiple accounts.** User has multiple accounts with staggered statement cycles (e.g. an Amex cycle running the 21st-to-21st) — a mid-cycle transaction entered manually off one statement reliably reappears verbatim on the next statement, since the next cycle re-covers those days. Two changes: (1) `ImportBatch` gained an optional `accountId` (`backend/src/models/ImportBatch.ts`) — set via a new "Which account is this statement for?" selector on the upload step (`Import.page.tsx`) — which pre-fills every row's `accountId` and, critically, scopes `findPossibleDuplicate()`'s amount+±3-day-window match to that account. Without this scoping, matching was global across every account, which both under- and over-fires: it missed nothing extra, but a coincidental same-amount charge on a *different* card would have false-positived as a duplicate. Verified with two accounts — an unrelated same-amount transaction on a different account was correctly left `pending` (not flagged), while the true cross-cycle duplicate on the *same* account was correctly flagged and defaulted to skip. (2) Previously, a detected `possibleDuplicateOf` was just a warning badge — the row still defaulted to `status: "pending"` and would commit unless manually skipped, which is backwards for a workflow where duplicates are the expected case, not the exception. Fixed to match the `likelyTransfer` treatment: a duplicate hit now also defaults the row to `status: "skipped"` in `toStagedRows()`, and the review table gives it the same non-dimmed amber "excluded by default" treatment rather than a passive badge — the user still has to explicitly un-skip to include it.
- [x] **Two runtime gotchas found & fixed while wiring PDF parsing (not caught by `tsc`, only by actually invoking the endpoint):** (1) `pdf-parse` (via `pdfjs-dist`) references the `DOMMatrix` global even for text-only extraction, which doesn't exist in Node — polyfilled via `@napi-rs/canvas`'s `DOMMatrix`, and deliberately wired with a literal `require()` rather than an `import` in `importParsing.ts`, because ESM `import` statements get hoisted above the file's own code by the bundler, which ran the polyfill assignment too late. (2) `@napi-rs/canvas` is a native `.node` addon esbuild can't bundle, and `pdf-parse` separately ships a `pdf.worker.mjs` asset it resolves relative to its own package directory at runtime, which bundling also breaks — both packages added to `custom.esbuild.exclude` in `serverless.yml` so they ship as real `node_modules` deps instead of being inlined. **Known follow-up risk, not resolved here:** `@napi-rs/canvas`'s native binary is platform-specific (installed here as `@napi-rs/canvas-darwin-arm64`); a real deploy from a non-Linux-x64 machine will need the correct `optionalDependencies` variant to resolve at deploy time (standard concern for native npm modules in Lambda) — flagging for whenever this actually gets deployed, not addressed in this dev-only pass.
- [x] Verify: `tsc --noEmit` clean on both frontend and backend. Full curl round trip against the live dev backend and real seeded category/data: CSV upload → auto column mapping → duplicate detected correctly against a seeded expense (±3 day / same-amount window) → per-row `PATCH` to fill category/owner → commit blocked with a clear error while a row was still missing a required field → commit succeeded once resolved → confirmed the resulting `Expense`/`Income` docs via `GET /expenses` and `GET /income` (correct amount/owner/category/month). Repeated with a real `.xlsx` file (debit/credit columns) and a real `.pdf` file (line-heuristic parse, all rows correctly flagged `confidence: "low"`) — both parsed correctly. **Found and fixed a real bug during this pass:** commit validation originally required `categoryId` on every non-skipped row, but `Income` documents have no `categoryId` field at all — this blocked every income-only import; fixed to only require `categoryId` on expense-type rows. All test data cleaned up from the dev database afterward. Frontend UI (`Import.page.tsx` and its components) type/lint-clean but **not manually walked through in a browser** — `chromium-cli`/`playwright` unavailable in this environment (confirmed same limitation noted in items 1/3/7); recommend a manual pass (upload each file type, fill the review table, commit, confirm the transaction shows up on Expenses/Income/Dashboard without a refresh) next time the app is open in a browser.

## Flagged — not scheduled

- Onboarding wizard ("setup your world" first-run flow)
- Widget marketplace concept (extension of bento grid, distribution mechanic)

Both revisit if/when monetization work actually starts.
