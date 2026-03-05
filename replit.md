# Agora — Open Repository for AI Prompts & Agent Personas

## Overview
Community-driven platform for publishing, discovering, and running AI prompts and agent personas. Features ranked feeds, search, stars/bookmarks, comments, AI-powered content enhancement, and a creator dashboard.

## Architecture
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui + TanStack Query + wouter
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL via Drizzle ORM
- **Auth**: Replit Auth (OIDC via openid-client + passport)
- **AI**: OpenAI via Replit AI Integrations (AI_INTEGRATIONS_OPENAI_API_KEY/BASE_URL)

## Key Files
- `shared/schema.ts` — Drizzle schema (prompts, stars, comments, collections, collectionItems) + re-exports from models/auth.ts and models/chat.ts
- `server/routes.ts` — All API routes with Zod validation and ownership checks
- `server/storage.ts` — IStorage interface + DatabaseStorage class
- `server/index.ts` — Express setup, auth middleware, route registration
- `server/replit_integrations/auth/` — Replit Auth OIDC integration
- `client/src/App.tsx` — All routes with lazy-loaded pages
- `client/src/components/prompt-card.tsx` — Shared prompt card component
- `client/src/components/navbar.tsx` — Top navbar with auth, dark mode toggle
- `client/src/components/theme-provider.tsx` — Dark mode provider

## Pages
- `/` — Homepage with ranked feed, trending tags, top creators sidebar
- `/explore` — Search & filter with URL-driven state
- `/p/:id` — Prompt detail with content viewer, actions, comments
- `/create` — 3-step creation flow (type → editor → preview)
- `/u/:id` — Public user profile
- `/dashboard` — Creator dashboard overview
- `/dashboard/prompts` — Manage published/draft content
- `/dashboard/collections` — Manage collections

## API Routes
- `GET /api/feed` — Ranked feed with period filter
- `GET /api/search` — Full-text search with type/sort/tag filters
- `GET/POST/PATCH/DELETE /api/prompts/:id` — CRUD with Zod validation
- `POST /api/prompts/:id/star` — Toggle star
- `POST /api/prompts/:id/track` — Engagement tracking (view/copy/download/run/share)
- `GET/POST /api/prompts/:id/comments` — Comments with threading
- `DELETE /api/comments/:id` — Delete own comments (ownership enforced)
- `GET/POST/DELETE /api/collections` — Collections CRUD (ownership enforced)
- `GET/POST/DELETE /api/collections/:id/items` — Collection items (ownership enforced)
- `GET /api/users/:id` — Public user profile
- `GET /api/dashboard/stats` — Dashboard statistics
- `POST /api/enhance` — AI-powered content enhancement via OpenAI

## Database Schema
- `users` / `sessions` — From Replit Auth integration
- `prompts` — id, userId, type, title, slug, description, content, tags[], status, engagement counts, timestamps
- `stars` — userId + promptId (unique)
- `comments` — userId, promptId, parentId (threading), content
- `collections` — userId, name
- `collection_items` — collectionId, promptId
- `conversations` / `messages` — From OpenAI chat integration

## Security
- All mutation routes require authentication via `isAuthenticated` middleware
- Ownership checks on: prompt update/delete, comment delete, collection CRUD
- Zod schema validation on prompt create/update
- ID parsing with NaN validation on all parameterized routes

## Conventions
- `apiRequest(method, url, data)` for mutations in frontend
- `useQuery({ queryKey: [url] })` for data fetching (default fetcher configured)
- Use array query keys for cache invalidation: `['/api/prompts', id]`
- `hover-elevate` / `toggle-elevate` CSS classes for interaction effects
- `data-testid` attributes on all interactive/display elements
- Feed scoring: starCount*10 + copyCount*5 + downloadCount*5 + runCount*15 + viewCount + shareCount*3
