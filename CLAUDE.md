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
```

**frontend/.env**:
```
VITE_API_BASE_URL=http://localhost:4000
```

## Architecture

### Stack
- **Frontend**: React 19 + TypeScript + Vite, Redux Toolkit (client state), React Query (server state/caching), Axios, Recharts, Tailwind CSS
- **Backend**: Node.js 20 on AWS Lambda + API Gateway, Serverless Framework, Mongoose/MongoDB Atlas, Anthropic Claude API
- **Local dev**: Serverless Offline emulates Lambda on port 4000; Vite serves frontend on port 5173

### Frontend Structure
Feature-based modules under `frontend/src/features/` (dashboard, expenses, income, investments, goals, budgets, categories, ai-insights). Shared UI follows atomic design (`shared/atoms`, `shared/molecules`, `shared/organisms`). Path alias `@` maps to `./src`.

### Backend Structure
Each domain has a handler file in `backend/src/handlers/` and a Mongoose model in `backend/src/models/`. Utility functions in `backend/src/utils/` cover DB connection, response formatting, and AI prompt building. Lambda functions are defined in `backend/serverless.yml` with timeouts of 29s (60s for AI insights) and CORS pre-configured for CloudFront and localhost:5173.

### Data Flow
Frontend (React Query + Axios) → API Gateway (port 4000 dev) → Lambda handlers → MongoDB Atlas. AI insights are cached per-month in the `aiinsightcaches` collection to avoid redundant Claude API calls.

### API Surface (~28 Lambda functions)
- `GET /dashboard/summary`
- `/expenses` — CRUD + monthly totals
- `/income` — CRUD
- `/investments` — CRUD + summary
- `/goals` — CRUD
- `/budgets` — CRUD + status + monthly
- `/categories` — CRUD (13 seeded defaults)
- `/ai/insights` — POST to generate, GET to retrieve by month (cached)
