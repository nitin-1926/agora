# Gateway, own keys, creator pool (2026-12-28)

- [x] Spending cap and gateway-only token for `agora`
- [x] `server/gateway.ts`: three-model fallback for Enhance, scores and rankings
- [x] Playground on visitors' own keys, encrypted per account
- [x] Credits pay for Enhance and answer reviews
- [x] Creator pool by engagement, as in the PRD
- [x] Tests, types, lint, build, bundle check, real calls, gateway logs, browser check
- [x] Live database migrated, a real `SESSION_PASSWORD` and the other variables on the host
- [ ] Owner: decide on the old provider keys in the env files

# God review: fix, finish, polish (2026-12-27)

Scope: whole repo. Payments (Stripe, real payouts) are excluded; only security holes there are fixed.

## Backend
- [x] Access rules: one readable-prompt check used by run, collections, stars, comments, covers
- [x] Public user responses never carry email or password hash
- [x] Auth recovery: resend code, password reset, safe re-registration, handle at sign-up
- [x] AI: live models, provider errors surface, refunds on failure, fenced JSON, disconnects handled
- [x] One run endpoint (prompts x models, or a collection) replacing three copies
- [x] Credits, stars, payouts atomic; unique constraints; capped inputs; rate limits
- [x] Feed returns authors, covers served by URL, tags searchable, pagination clamped
- [x] Seed: users, scores, forks, comments; re-runnable; npm script

## Frontend
- [x] Shell without auth flash; server-rendered public pages
- [x] Landing + explore, cards, detail (markdown, lineage, comments), profile, editor
- [x] Run page: compare prompts, compare models, run a collection, fill {{variables}}
- [x] Dashboard, collections, history, credits, payouts, auth screens
- [x] Error states, 404, metadata, robots, sitemap, icon, social images
- [x] Both themes readable; keyboard and screen-reader access

## Cleanup and proof
- [x] Remove unused files, dependencies, tables from code; lint config; README
- [x] Tests for the riskiest logic
- [x] tsc, eslint, build, tests, production start
- [x] Browser flows logged out and logged in, desktop and 375px, both themes
- [x] Real AI calls: enhance, score, run
- [x] Final review pass, DEVLOG, review section below

## Review
- Types, lint, build and 24 tests pass; the production build was started and used in a browser.
- Real calls made: Enhance, publish score, runs on Flash-Lite and all three GPT-6 models, ranking, and a stalled Gemini 3.8 Flash that was refunded. Gemini 3.8 Flash never answered (provider overloaded).
- Not exercised: sending real email, any deployed host.
- Left for the owner: `npm run db:push` on the real database, `.env.example`, committing.
