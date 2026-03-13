# Agora — Open Repository for AI Prompts & Agent Personas

## Overview
Community-driven platform for publishing, discovering, and running AI prompts and agent personas. Features ranked feeds, search, stars/bookmarks, comments, AI-powered content enhancement, multi-model prompt running with comparison and internal scoring, an internal credit system, collections as AI context, streaming AI interactions, and a creator dashboard with sidebar navigation.

## Architecture
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui + TanStack Query + wouter
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL via Drizzle ORM
- **Auth**: Replit Auth (OIDC via openid-client + passport)
- **AI**: OpenAI + Anthropic via Replit AI Integrations (AI_INTEGRATIONS_OPENAI_API_KEY/BASE_URL, AI_INTEGRATIONS_ANTHROPIC_API_KEY/BASE_URL)
- **Credits**: Internal credit system (no Stripe — credits are virtual/internal only)

## Key Files
- `shared/schema.ts` — Drizzle schema (prompts, stars, comments, collections, collectionItems, promptRuns, runComparisons, comparisonRuns, creditTransactions, userCredits, payouts) + re-exports from models/auth.ts and models/chat.ts
- `server/routes.ts` — All API routes with Zod validation and ownership checks
- `server/storage.ts` — IStorage interface + DatabaseStorage class
- `server/index.ts` — Express setup, auth middleware, route registration
- `server/replit_integrations/auth/` — Replit Auth OIDC integration
- `client/src/App.tsx` — All routes with lazy-loaded pages, conditional sidebar layout for authenticated users
- `client/src/components/prompt-card.tsx` — Shared prompt card component
- `client/src/components/navbar.tsx` — Top navbar with auth, dark mode toggle, credit balance
- `client/src/components/app-sidebar.tsx` — Authenticated sidebar with full navigation (Playground, Payouts links)
- `client/src/components/save-to-collection.tsx` — Save-to-collection popover with inline collection creation
- `client/src/components/theme-provider.tsx` — Dark mode provider
- `client/src/lib/streaming.ts` — Shared SSE streaming utility (streamSSE, fetchSSE)

## Pages
- `/dashboard` — Creator analytics dashboard: compact KPI stat badges (stars, copies, runs, published, drafts), "Performance over time" area chart (stars & runs via Recharts), "Top content" horizontal bar chart (by views), "Content breakdown" donut chart (by type), recent content list
- `/` — Combined home+explore page: search bar, type/sort filters (URL-driven), tag filters, ranked feed, trending tags + top creators right sidebar (sticky); hero shown to unauthenticated users only
- `/explore` — Redirects to `/`
- `/p/:id` — Prompt detail with content viewer, actions, comments, Run button
- `/create` — 3-step creation flow with streaming AI enhance
- `/u/:id` — Public user profile
- `/dashboard` — Creator dashboard overview
- `/dashboard/prompts` — Manage published/draft content
- `/dashboard/collections` — Manage collections (Favourites undeletable, heart icon); save-to-collection from prompt cards & detail
- `/run` — Playground: multi-prompt comparison via "@" mention from collections, single model, side-by-side streaming, LLM council scoring
- `/run-history` — Past runs with expandable cards, scores, model info
- `/credits` — Credit balance, purchase tiers, transaction history
- `/payouts` — Creator payouts with eligibility checklist (3+ published, 50+ stars, 10+ runs by others, 7+ days, 50+ credits earned), payout requests, history

## API Routes
- `GET /api/feed` — Ranked feed with period filter
- `GET /api/search` — Full-text search with type/sort/tag filters
- `GET/POST/PATCH/DELETE /api/prompts/:id` — CRUD with Zod validation
- `POST /api/prompts/:id/star` — Toggle star (auto-syncs with Favourites collection)
- `POST /api/prompts/:id/track` — Engagement tracking (view/copy/download/run/share)
- `GET/POST /api/prompts/:id/comments` — Comments with threading
- `DELETE /api/comments/:id` — Delete own comments (ownership enforced)
- `GET/POST/DELETE /api/collections` — Collections CRUD (ownership enforced)
- `GET/POST/DELETE /api/collections/:id/items` — Collection items (ownership enforced)
- `GET /api/users/:id` — Public user profile
- `GET /api/dashboard/stats` — Dashboard statistics
- `POST /api/enhance` — AI-powered content enhancement via streaming SSE
- `POST /api/run` — Run prompt against selected model with streaming SSE + scoring
- `POST /api/run/compare` — Comparison run across multiple models with streaming SSE
- `POST /api/run/playground` — Multi-prompt comparison: same model, different prompts, LLM council scoring
- `GET /api/prompts/:id/collections` — Which of user's collections contain this prompt
- `GET /api/payouts/eligibility` — Payout eligibility checklist with criteria progress
- `GET /api/runs` — User's run history
- `GET /api/models` — Available AI models with credit costs
- `GET /api/credits/balance` — User's credit balance
- `POST /api/credits/purchase` — Purchase credits (internal, adds to balance)
- `GET /api/credits/history` — Transaction history
- `GET /api/earnings` — Creator earnings summary
- `POST /api/payouts/request` — Request payout
- `GET /api/payouts` — Payout history

## Database Schema
- `users` / `sessions` — From Replit Auth integration
- `prompts` — id, userId, type, title, slug, description, content, tags[], status, engagement counts, timestamps
- `stars` — userId + promptId (unique)
- `comments` — userId, promptId, parentId (threading), content
- `collections` — userId, name, isDefault (boolean, for Favourites collection)
- `collection_items` — collectionId, promptId
- `prompt_runs` — id, userId, promptId (nullable), collectionId (nullable), model, provider, userInput, systemPrompt, output, scores (jsonb), tokenCount, creditCost, latencyMs, createdAt
- `run_comparisons` — id, userId, title, createdAt
- `comparison_runs` — id, comparisonId, runId
- `credit_transactions` — id, userId, type (purchase/usage/earning/bonus), amount, description, stripePaymentId (nullable), createdAt
- `user_credits` — userId (PK), balance (default 0), updatedAt
- `payouts` — id, userId, amount, status (pending/processing/completed/failed), stripeTransferId (nullable), createdAt, processedAt
- `conversations` / `messages` — From OpenAI chat integration

## AI Model Configuration
- GPT-4o: 3 credits (provider: openai)
- GPT-3.5-turbo: 1 credit (provider: openai)
- Claude Sonnet: 3 credits (provider: anthropic, model: claude-sonnet-4-6)
- Claude Opus: 8 credits (provider: anthropic, model: claude-opus-4-6)
- Claude Haiku: 1 credit (provider: anthropic, model: claude-haiku-4-5)

## Credit System
- New users receive 20 bonus credits on first API call (ensureUserCredits)
- Credits deducted on prompt runs based on model cost
- Creators earn 30% of run credit cost when their prompts are run by others
- Internal scoring after runs: GPT-4o evaluates relevance/coherence/helpfulness (0-100)

## Security
- All mutation routes require authentication via `isAuthenticated` middleware
- Ownership checks on: prompt update/delete, comment delete, collection CRUD
- Zod schema validation on prompt create/update
- ID parsing with NaN validation on all parameterized routes
- Credit balance checked before prompt runs

## Conventions
- `apiRequest(method, url, data)` for mutations in frontend
- `useQuery({ queryKey: [url] })` for data fetching (default fetcher configured)
- Use array query keys for cache invalidation: `['/api/prompts', id]`
- `hover-elevate` / `toggle-elevate` CSS classes for interaction effects
- `data-testid` attributes on all interactive/display elements
- Feed scoring: starCount*10 + copyCount*5 + downloadCount*5 + runCount*15 + viewCount + shareCount*3
- SSE streaming: Content-Type text/event-stream, `data: ${JSON.stringify(chunk)}\n\n` format
- Authenticated layout: sidebar + main content flex layout; unauthenticated: full-width
