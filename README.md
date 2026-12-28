# Agora

[![CI](https://github.com/nitin-1926/agora/actions/workflows/ci.yml/badge.svg)](https://github.com/nitin-1926/agora/actions/workflows/ci.yml)

An open library of AI prompts, agent personas and rules files. Read one, run it on current models with your own API key, fork it, and the original author stays credited however many forks deep it goes.

Live at [agora.nitingupta.xyz](https://agora.nitingupta.xyz).

![The Agora landing page](docs/landing.png)

## What it does

- **Browse without an account.** Search, filter by type or tag, and sort by trending, top rated or most starred.
- **Fork with credit.** Every fork keeps a line back to its parent and to the first author.
- **Playground.** Fill in a prompt's `{{variables}}` and compare several models, or several prompts, side by side. Runs use the visitor's own Anthropic, Google or OpenAI key. Answers stream in, and one credit gets them scored and ranked.
- **Quality review.** Publishing a prompt gets it a score out of 100 with the reason. "Enhance with AI" rewrites a draft for one credit and can be undone.
- **Collections.** Group prompts and run the whole group as context for one message.
- **Creator pool.** Each month 10,000 credits are shared among creators by how many people ran, starred, forked, commented on, copied, downloaded, shared or viewed their prompts.
- **Creator pages and stats.** Stars, runs and views over 30 days, run history and a credit ledger.

Billing isn't connected: credit packs are free to claim once, and payout requests are recorded but not paid.

![A prompt page showing its lineage and quality review](docs/prompt.png)

## Run it

You need Node 20.9 or newer and a Postgres database.

```bash
npm install
cp .env.example .env     # then fill it in, see below
npm run db:push          # creates the tables
npm run db:seed          # optional demo content; add SEED_DEMO_PASSWORD=... to log in as demo@agora.test
npm run dev
```

`db:push` and `db:seed` write to whatever `DATABASE_URL` points at.

| Variable | Needed for |
|---|---|
| `DATABASE_URL` | Everything |
| `SESSION_PASSWORD` | Signing in. At least 32 random characters: `openssl rand -base64 32` |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_GATEWAY_TOKEN` | Enhance, scores and rankings. They go through a Cloudflare AI Gateway that holds the provider keys |
| `API_KEY_SECRET` | Encrypting the keys visitors save for the playground. `openssl rand -base64 32` |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Emailing codes. Without them, `npm run dev` prints the code in the terminal |
| `NEXT_PUBLIC_APP_ORIGIN` | Absolute links in the sitemap and share images |

`.env.local` overrides `.env`, including with empty values.

## How it's built

Next.js 15 (App Router), React 18, TypeScript, Tailwind, TanStack Query, Drizzle on Postgres, iron-session, and the Vercel AI SDK.

| Path | Holds |
|---|---|
| `app/` | Routes. Public pages are rendered on the server; `app/api/` files are one-line wrappers |
| `server/` | Route logic, database access (`storage.ts`), AI calls, mail, rate limits |
| `screens/`, `components/`, `hooks/`, `lib/` | The interface |
| `shared/` | Database schema and the types both sides use |
| `docs/adr/` | Decisions worth explaining |

Some details that took care:

- Credits, stars and one-time codes are single conditional SQL statements, so parallel requests can't overdraw, double count or reuse them.
- Every way to reach a prompt goes through the same "can this person read it" rule, so drafts don't leak through collections, forks, comments or share images.
- Runs stream over server-sent events. Closing the tab cancels the model call.
- Agora's own AI calls try three models in turn (`server/gateway.ts`), but never switch once text is on screen.
- Visitors' API keys are encrypted with AES-256-GCM, tied to their account, and never sent back or logged.

## Checks

```bash
npm run check    # types
npm run lint
npm test         # set TEST_DATABASE_URL to a throwaway database to include the storage tests
npm run build
```

## License

[MIT](LICENSE)
