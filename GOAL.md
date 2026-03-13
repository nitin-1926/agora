# Agora — v1 Launch Goal

## One-liner
**"Notion-quality cards + GitHub-style social + an AI quality layer that helps you write better prompts and surfaces the best ones."**

Public framing: *Publish, fork, and remix AI prompts that actually work.*

## Positioning
- **Hero (B1+B2)**: a beautiful, social, *forkable* prompt library with real creator primitives.
- **Differentiator (#8)**: an AI quality layer — "Enhance with AI" in the editor + auto-scored prompt cards + a "Top Rated" sort.
- **Demoted (A)**: multi-model comparison playground stays as a power-user tab, not the front door.
- **Not pursued**: real-time billing, follower graph, version-diff viewer, council voting UI.

## In scope for v1 ("must ship")
1. **Landing + explore feed redesign** — B1 aesthetic. Hero, polished card grid, real product feel.
2. **Cover images + markdown-rendered detail page** — half of B1. Prompts look like Notion pages, not Bootstrap forum posts.
3. **Forking with attribution chain** — the B2 wedge. `forkedFromId` + "Forked from @alice" on detail. Visible attribution everywhere.
4. **Creator profile polish** — avatar, bio, handle (`/u/handle`), portfolio grid, aggregate stats (runs, stars, forks).
5. **AI quality layer (#8)** — polished "Enhance with AI" button in editor; auto-quality-score on publish; quality badge on cards; "Top Rated" sort on Explore.

## Faked in v1 ("good enough")
- **Follows** — "Follow" button on profile = star-all-prompts proxy with a count. No follow graph table.
- **Billing** — `credits/add` UI shows a "Request more credits" form that emails the owner. No Stripe wiring.

## Cut from v1
- Version history with diff viewer (forks subsume this socially)
- Council/scoring multi-judge UI (the single quality score is enough)
- Real follow graph + activity feed

## Pre-flight (just do, don't task as features)
- Bump Next.js to latest stable
- Delete the stale tracked `client/` directory (mid-migration debt)
- TypeScript clean (`npm run check`)
- Build passes (`npm run build`)
- SEO/OG metadata pass on key pages

## Definition of done
- Logged-out visitor lands → understands the value in 8 seconds → can browse and read prompts → hits a wall only when running/publishing.
- Logged-in user can: publish a prompt with a cover image, fork someone else's, see their creator profile populated, see their prompt scored.
- `npm run build && npm run check` clean.
- A screenshot of the landing page is something I'd post on Twitter without embarrassment.

## Out of scope (deliberately)
- Real Stripe / payouts (faked).
- Real follow graph (faked).
- Mobile-app-quality animation polish on every screen (hero pages only).
- i18n, A11y audit beyond keyboard nav + alt text basics.
- Performance optimization beyond "no obvious N+1s on hot paths."
