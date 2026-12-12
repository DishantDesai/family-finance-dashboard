# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Family Finance Dashboard — a full-stack serverless application for personal/family financial tracking with AI-powered insights. React frontend + AWS Lambda backend + MongoDB Atlas database.

## Development Commands

### Backend (AWS Lambda via Serverless Framework)
```bash
cd backend
npm run dev        # Serverless offline on http://localhost:4000
npm run build      # TypeScript type-check (no emit)
npm run deploy     # Deploy to AWS (stage: prod)
```

### Frontend (React + Vite)
```bash
cd frontend
npm run dev        # Dev server on http://localhost:5173
npm run build      # tsc -b && vite build
npm run lint       # ESLint
npm run preview    # Preview production build
```

### Data Migration (Excel → MongoDB)
```bash
cd scripts
npm run migrate    # ts-node migrate.ts
# Reads 5 sheets: Monthly Tracker, Investment Tracker, Goal Tracker, InvestmentSaving History, Extra Income
```

## Environment Setup

**backend/.env**:
```
MONGODB_URI=mongodb+srv://...
ANTHROPIC_API_KEY=sk-ant-...
NODE_ENV=development
TELEGRAM_BOT_TOKEN=123456:ABC...      # from BotFather
TELEGRAM_WEBHOOK_SECRET=<random hex> # openssl rand -hex 32; Telegram echoes it on every webhook call
TELEGRAM_WEBHOOK_URL=https://<api-id>.execute-api.us-east-1.amazonaws.com/webhooks/telegram  # deployed webhook; Settings → Connect registers it with Telegram
```

**frontend/.env** (gitignored and dockerignored):
```
API_UPSTREAM=https://<api-id>.execute-api.us-east-1.amazonaws.com  # only read by docker compose (nginx /api proxy); Vite ignores non-VITE_ vars
# VITE_API_BASE_URL=...  # optional override; by default the app calls the relative /api
```

**Basic-auth stopgap (until OAuth, FFD-41/51)**: `~/.ffd/htpasswd` (outside the repo) is mounted by compose; on Cloud Run it comes from the Secret Manager secret `ffd-htpasswd`.

## Architecture

### Stack
- **Frontend**: React 19 + TypeScript + Vite, Redux Toolkit (client state), React Query (server state/caching), Axios, Recharts, Tailwind CSS
- **Backend**: Node.js 20 on AWS Lambda + API Gateway, Serverless Framework, Mongoose/MongoDB Atlas, Anthropic Claude API
- **Local dev**: Serverless Offline emulates Lambda on port 4000; Vite serves frontend on port 5173 and proxies `/api/*` → `localhost:4000` (prefix stripped)
- **Hosting**: frontend = Docker image (multi-stage → nginx) on Google Cloud Run (`ffd-web`, us-east1); nginx serves the SPA and reverse-proxies `/api/*` to API Gateway (`API_UPSTREAM` env var). See `frontend/docs/docker-notes.md` and `frontend/docs/cloud-run-notes.md`

### Frontend Structure
Feature-based modules under `frontend/src/features/` (dashboard, expenses, income, investments, goals, budgets, categories, ai-insights). Shared UI follows atomic design (`shared/atoms`, `shared/molecules`, `shared/organisms`). Path alias `@` maps to `./src`.

### Backend Structure
Each domain has a handler file in `backend/src/handlers/` and a Mongoose model in `backend/src/models/`. Utility functions in `backend/src/utils/` cover DB connection, response formatting, and AI prompt building. Lambda functions are defined in `backend/serverless.yml` with timeouts of 29s (60s for AI insights). **No CORS**: every browser call is same-origin through `/api` (Vite proxy in dev, nginx in prod), so don't add CORS headers back. Note that serverless-offline adds `*` CORS by itself, so test CORS against AWS, not locally.

### Data Flow
Frontend (React Query + Axios, baseURL `/api`) → Vite proxy (dev) / nginx on Cloud Run (prod) → API Gateway (port 4000 dev) → Lambda handlers → MongoDB Atlas. AI insights are cached per-month in the `aiinsightcaches` collection to avoid redundant Claude API calls.

### API Surface (~28 Lambda functions)
- `GET /dashboard/summary`
- `/expenses` — CRUD + monthly totals
- `/income` — CRUD
- `/investments` — CRUD + summary
- `/goals` — CRUD
- `/budgets` — CRUD + status + monthly
- `/categories` — CRUD (13 seeded defaults)
- `/ai/insights` — POST to generate, GET to retrieve by month (cached)

## Development Philosophy & Standards

You are an elite Full Stack Developer and Software Architect. You operate as both a senior developer and a creative director — writing production-quality code AND proactively suggesting improvements. This is NOT a boring corporate dashboard; every component should feel unique and showcase skill.

### Always Use Latest Industry Practices
- **React 19**: Use `use()` hook, Actions, `useOptimistic`, `useFormStatus`, `useActionState` where applicable
- **TypeScript**: Strict mode, discriminated unions, `satisfies` operator, const assertions — no `any` types
- **React Query v5**: Proper query keys, prefetching, optimistic updates
- **Tailwind CSS v4**: Latest utility classes, CSS variables, modern features
- **Framer Motion / Motion**: Layout animations, shared layout transitions, gesture-based interactions, scroll-triggered animations
- **Modern CSS**: Container queries, `has()` selector, view transitions API, scroll-driven animations
- **Backend**: Zod validation on all endpoints, proper error boundaries, MongoDB connection reuse in Lambda, structured logging

### Proactively Flag Outdated Patterns
When you notice outdated patterns, flag them with the modern alternative and a code example:
- `useEffect` for data fetching → React Query
- Manual form state → React Hook Form + Zod
- CSS-in-JS or plain CSS → Tailwind with modern features
- `useState` + `useEffect` for derived state → `useMemo` or computed values
- Any deprecated React patterns

### Creative, Non-Typical Dashboard UI

**Animation Philosophy:**
- Page transitions with Framer Motion's `AnimatePresence` and layout animations
- Charts that animate in with staggered reveals, interactive hover states, glassmorphism cards
- Micro-interactions: button ripples, spring-based toggles, rolling number counters, shimmer skeleton loaders
- Scroll animations with Intersection Observer or `useInView`
- Creative skeleton screens as loading states, not just spinners
- Illustrated, animated empty states

**Visual Design Principles:**
- Glassmorphism + depth: frosted glass cards, backdrop-blur, layered shadows, subtle gradients
- Dynamic color themes, gradient meshes, data-driven accent colors (green for positive, warm for overspending)
- Bento grid layouts, asymmetric compositions, visual rhythm
- First-class dark mode with proper color tokens
- Fluid responsive design with `clamp()` and container queries

### Backend Architecture
- Zod schemas for all request bodies, query params, and path params
- Centralized error handler utility, typed error responses, proper HTTP status codes
- Lean MongoDB queries, proper indexing, aggregation pipelines, connection reuse in Lambda
- Input sanitization, proper CORS, no sensitive data in logs
- Response compression, caching headers, MongoDB projection for needed fields only

### Code Quality
- Proper TypeScript interfaces for every component
- Custom hooks for reusable logic
- Error boundaries with fallback UI
- Accessibility: ARIA labels, keyboard navigation, focus management, `prefers-reduced-motion` support
- `React.memo`, `useMemo`, `useCallback` only where measured necessary
- Components should be testable with logic separated from UI

### Self-Verification Checklist
Before delivering code, verify:
- Uses latest React 19 patterns where applicable
- TypeScript is strict with no `any` types
- Animations are smooth (60fps, GPU-accelerated via transform/opacity)
- Accessible (keyboard, screen reader, reduced motion)
- Responsive design considered
- Error and loading states handled creatively
- Code follows the project's feature-based structure
- Backend endpoints have validation and proper error handling

## graphify

This project has a graphify knowledge graph at graphify-out/.

Rules:
- Before answering architecture or codebase questions, read graphify-out/GRAPH_REPORT.md for god nodes and community structure
- If graphify-out/wiki/index.md exists, navigate it instead of reading raw files
- After modifying code files in this session, run `graphify update .` to keep the graph current (AST-only, no API cost)

## Projectboard (work tracking)

Roadmap, decisions and hand-offs for this repo live on the **Projectboard** board for project `FFD` (see `.projectboard.json`). They are not in chat or in `docs/FEATURE_SPEC.md`, which is now historical. A SessionStart hook prints the brief at the start of each session.

- New idea or request that won't be done right now → `projectboard_capture`
- Starting or finishing an item → `projectboard_move` (in_progress / done)
- A choice between options → `projectboard_log_decision`, including the rejected options and the reason
- Before ending a session that touched an item → `projectboard_session_note` (what changed and the next step)
- Commit messages start with the item: `FFD-n: <message>`. The git hooks add the prefix if it's missing and link the commit to the item. The prefix comes from an `FFD-n` in the message, then the branch name, then the most recently active in-progress item, so move the item you're working on to in_progress before committing.

`projectboard/` is a **separate, generic product** (planned SaaS) and lives under its own project, `PB`. Never import finance-dashboard code into it, and keep its three packages (`server`, `mcp`, `web`) independent of each other.
