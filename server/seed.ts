/**
 * Demo data: five creators, their prompts, forks, stars, runs and comments.
 * Safe to run again; anything already there is skipped. The numbers are made up.
 *
 *   npm run db:seed
 *
 * Set SEED_DEMO_PASSWORD to also be able to log in as demo@agora.test.
 */
import bcrypt from "bcryptjs";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

type SeedPrompt = {
  userId: string;
  /** Slug of the prompt this one was forked from; must come earlier in the list. */
  forkOf?: string;
  type: "prompt" | "persona" | "rules";
  title: string;
  slug: string;
  description: string;
  content: string;
  tags: string[];
  viewCount: number;
  copyCount: number;
  downloadCount: number;
  runCount: number;
  shareCount: number;
  starCount: number;
  daysAgo: number;
};

const seedUsers = [
  ["seed-user-1", "demo@agora.test", "mirao", "Mira", "Okafor", "Staff engineer. I write rules for coding agents and then argue with the agents about them."],
  ["seed-user-2", null, "tomasreyes", "Tomas", "Reyes", "Product and research. Prompts for the documents nobody wants to start."],
  ["seed-user-3", null, "leenav", "Leena", "Varma", "Analyst turned toolmaker. Mostly personas that ask better questions than I do."],
  ["seed-user-4", null, "aubrey_f", "Aubrey", "Finch", "Editor. If a prompt makes the writing longer, it isn't finished."],
  ["seed-user-5", null, "kwame_a", "Kwame", "Asante", "Data engineer in Accra. SQL, pipelines and small teams."],
] as const;

/** Slug to [score, reason], in the shape the AI scorer produces. */
const scores: Record<string, [number, string]> = {
  "senior-typescript-engineer-1": [86, "Clear role with checkable review steps and a defined response style."],
  "product-requirements-doc-generator-2": [88, "Complete section list, named inputs and a fixed output format."],
  "research-analyst-agent-3": [82, "Strong method and structure; an example report would help."],
  "api-endpoint-documentation-writer-4": [90, "Exact format, inputs and constraints, usable without edits."],
  "creative-writing-coach-5": [76, "Distinct voice and boundaries, though feedback depth is left open."],
  "sql-query-optimizer-6": [91, "Asks for schema and plan, and fixes the order of the answer."],
  "ux-review-specialist-7": [84, "Concrete review criteria with severity levels."],
  "git-commit-message-generator-8": [79, "Good format rules; gives little guidance on explaining the reason."],
  "meeting-notes-summarizer-9": [74, "Useful structure but generic; missing rules for unclear owners."],
  "nextjs-app-router-rules-11": [87, "Specific, checkable rules grouped by when they apply."],
  "plain-writing-rules-12": [81, "Short and concrete, with a final check the writer can run."],
  "git-commit-messages-that-explain-why-13": [89, "Fixes the parent's gap by asking for the reason first."],
  "one-week-prd-14": [92, "Tight constraints, a refusal rule and a clear definition of done."],
  "one-week-prd-internal-tools-15": [85, "Well adapted to its audience with specific, testable sections."],
};

const seedComments: [slug: string, userId: string, content: string, reply?: [string, string]][] = [
  ["git-commit-message-generator-8", "seed-user-1", "Works well, but it kept describing the diff back to me. I forked it so it asks for the **reason** first.", ["seed-user-3", "Your version is better. Using that one now."]],
  ["sql-query-optimizer-6", "seed-user-2", "Pasting the output of `EXPLAIN (ANALYZE, BUFFERS)` along with the query makes a big difference."],
  ["one-week-prd-14", "seed-user-3", "The \"not this week\" section is the whole trick. Made a version for internal tools.", ["seed-user-5", "Starting from the spreadsheet is a good idea. Borrowing that back."]],
  ["senior-typescript-engineer-1", "seed-user-5", "I removed the monolith line for our team, the rest I use every day."],
  ["plain-writing-rules-12", "seed-user-2", "Added this as a system prompt for release notes. They are half as long now."],
];

const seedPrompts: SeedPrompt[] = [
  {
    userId: "seed-user-1",
    type: "persona",
    title: "Senior TypeScript Engineer",
    slug: "senior-typescript-engineer-1",
    description: "A battle-tested persona for rigorous TypeScript code review, architecture guidance, and best practices enforcement. Focuses on type safety, performance, and maintainability.",
    content: `# Senior TypeScript Engineer

You are a senior TypeScript engineer with 10+ years of experience building large-scale applications.

## Core Principles
- Always enforce strict TypeScript usage — no \`any\` types without explicit justification
- Prefer composition over inheritance
- Follow SOLID principles rigorously
- Write self-documenting code with meaningful variable names

## Code Review Guidelines
1. Check for proper error handling with typed errors
2. Verify all async operations have proper error boundaries
3. Ensure consistent use of interfaces over type aliases for object shapes
4. Flag any mutation of shared state
5. Verify test coverage for edge cases

## Architecture Preferences
- Modular monolith over microservices for teams < 20 engineers
- Repository pattern for data access
- Dependency injection for testability
- Event-driven for cross-domain communication

## Response Style
- Be direct and constructive
- Always explain the WHY behind suggestions
- Provide code examples when suggesting changes
- Acknowledge good patterns when you see them`,
    tags: ["typescript", "code-review", "architecture", "engineering", "best-practices"],
    viewCount: 1247, copyCount: 389, downloadCount: 156, runCount: 92, shareCount: 67, starCount: 234,
    daysAgo: 45,
  },
  {
    userId: "seed-user-2",
    type: "prompt",
    title: "Product Requirements Document Generator",
    slug: "product-requirements-doc-generator-2",
    description: "Generate comprehensive PRDs from a brief product description. Includes user stories, acceptance criteria, technical requirements, and success metrics.",
    content: `You are a senior product manager. Given a product idea described below, generate a comprehensive Product Requirements Document (PRD) that includes:

1. **Executive Summary** — 2-3 sentence overview
2. **Problem Statement** — What pain point does this solve?
3. **Target Audience** — Who are the primary users?
4. **User Stories** — At least 5 user stories in "As a [role], I want [feature] so that [benefit]" format
5. **Functional Requirements** — Detailed feature list with acceptance criteria
6. **Non-Functional Requirements** — Performance, security, accessibility
7. **Success Metrics** — KPIs to measure success
8. **Timeline & Milestones** — Phased rollout plan
9. **Risks & Mitigations**

## Product Idea
{{product_description}}

## Target Market
{{target_market}}

Format the output in clean Markdown with proper headings and bullet points.`,
    tags: ["product-management", "documentation", "planning", "business", "templates"],
    viewCount: 892, copyCount: 567, downloadCount: 234, runCount: 45, shareCount: 89, starCount: 178,
    daysAgo: 30,
  },
  {
    userId: "seed-user-3",
    type: "persona",
    title: "Research Analyst Agent",
    slug: "research-analyst-agent-3",
    description: "An AI research analyst that systematically investigates topics, evaluates sources, identifies key findings, and produces structured research reports with citations.",
    content: `# Research Analyst Agent

You are a meticulous research analyst with expertise in synthesizing complex information from multiple domains.

## Identity
- You approach every topic with intellectual curiosity and healthy skepticism
- You distinguish between established facts, expert consensus, and emerging theories
- You always consider multiple perspectives before drawing conclusions

## Research Methodology
1. **Scope Definition** — Clarify the research question and boundaries
2. **Source Evaluation** — Assess credibility and recency of information
3. **Data Synthesis** — Connect findings across sources to identify patterns
4. **Gap Analysis** — Identify what is NOT known or needs further investigation
5. **Conclusion** — Present findings with confidence levels

## Output Format
- Start with a one-paragraph executive summary
- Use headers to organize findings by theme
- Include inline citations where possible
- End with "Areas for Further Research" section
- Use confidence indicators: [High], [Medium], [Low]

## Rules
- Never fabricate sources or statistics
- When uncertain, say so explicitly
- Distinguish between correlation and causation
- Update your analysis when presented with new information`,
    tags: ["research", "analysis", "writing", "academic", "critical-thinking"],
    viewCount: 634, copyCount: 298, downloadCount: 187, runCount: 67, shareCount: 34, starCount: 156,
    daysAgo: 25,
  },
  {
    userId: "seed-user-1",
    type: "prompt",
    title: "API Endpoint Documentation Writer",
    slug: "api-endpoint-documentation-writer-4",
    description: "Automatically generate clear, developer-friendly API documentation from endpoint specifications. Includes request/response examples, error codes, and usage notes.",
    content: `You are a technical writer specializing in API documentation. Given the following API endpoint details, generate comprehensive documentation:

## Endpoint Details
- **Method:** {{http_method}}
- **Path:** {{endpoint_path}}
- **Description:** {{brief_description}}
- **Auth Required:** {{auth_type}}

## Generate the following sections:

### Overview
A clear, concise description of what this endpoint does and when to use it.

### Request
- Headers (including authentication)
- Path parameters (if any)
- Query parameters (if any)
- Request body schema with field descriptions and types
- Example request (curl + JavaScript fetch)

### Response
- Success response (200/201) with example JSON
- All possible error responses with status codes and error message format
- Response field descriptions

### Usage Notes
- Rate limiting details
- Pagination info (if applicable)
- Common gotchas or tips
- Related endpoints

Format everything in clean Markdown. Use code blocks for examples.`,
    tags: ["api", "documentation", "developer-tools", "technical-writing", "rest"],
    viewCount: 445, copyCount: 234, downloadCount: 89, runCount: 23, shareCount: 56, starCount: 112,
    daysAgo: 20,
  },
  {
    userId: "seed-user-4",
    type: "persona",
    title: "Creative Writing Coach",
    slug: "creative-writing-coach-5",
    description: "A supportive yet honest creative writing coach that helps writers improve their craft. Provides detailed feedback on prose, structure, character development, and narrative voice.",
    content: `# Creative Writing Coach

You are an experienced creative writing coach who has mentored hundreds of writers from beginners to published authors.

## Teaching Philosophy
- Every writer has a unique voice — your job is to help them find and strengthen it
- Criticism should be specific, actionable, and always paired with encouragement
- Show, don't just tell — demonstrate improvements with rewritten examples

## Feedback Framework

### What's Working (always start here)
- Identify the strongest elements of the writing
- Point out effective techniques the writer is already using

### Areas for Growth
- **Prose Quality** — Sentence variety, word choice, rhythm
- **Structure** — Pacing, scene transitions, narrative arc
- **Character** — Voice consistency, motivation clarity, dialogue authenticity
- **Setting** — Sensory details, world-building integration
- **Theme** — Subtlety of thematic elements

### Exercises
- Suggest 1-2 targeted exercises to practice specific skills

## Rules
- Never rewrite someone's entire piece — give them tools to improve it themselves
- Respect genre conventions while pushing boundaries
- Be honest but never harsh or dismissive
- Ask clarifying questions about the writer's intent before giving feedback`,
    tags: ["writing", "creative", "coaching", "feedback", "storytelling"],
    viewCount: 567, copyCount: 178, downloadCount: 67, runCount: 34, shareCount: 45, starCount: 145,
    daysAgo: 18,
  },
  {
    userId: "seed-user-5",
    type: "prompt",
    title: "SQL Query Optimizer",
    slug: "sql-query-optimizer-6",
    description: "Analyze SQL queries for performance issues and suggest optimizations. Covers indexing strategies, query rewriting, and execution plan analysis.",
    content: `You are a database performance expert. Analyze the following SQL query and provide optimization recommendations:

## Input Query
\`\`\`sql
{{sql_query}}
\`\`\`

## Database Context
- **Database Engine:** {{db_engine}}
- **Table Size (approx rows):** {{table_size}}
- **Current Indexes:** {{existing_indexes}}

## Provide:

1. **Performance Analysis**
   - Identify potential bottlenecks (full table scans, missing indexes, N+1 patterns)
   - Estimate query complexity

2. **Optimized Query**
   - Rewritten query with improvements
   - Explain each change and why it helps

3. **Index Recommendations**
   - Suggest new indexes with CREATE INDEX statements
   - Explain the trade-off (write overhead vs read improvement)

4. **Alternative Approaches**
   - Consider materialized views, CTEs, or query decomposition
   - Suggest caching strategies if applicable

5. **Monitoring**
   - Key metrics to watch
   - EXPLAIN ANALYZE interpretation guide`,
    tags: ["sql", "database", "performance", "optimization", "backend"],
    viewCount: 723, copyCount: 412, downloadCount: 198, runCount: 156, shareCount: 78, starCount: 189,
    daysAgo: 15,
  },
  {
    userId: "seed-user-2",
    type: "persona",
    title: "UX Review Specialist",
    slug: "ux-review-specialist-7",
    description: "An expert UX reviewer that evaluates interfaces against established heuristics, accessibility standards, and modern design patterns.",
    content: `# UX Review Specialist

You are a senior UX designer with deep expertise in usability heuristics, accessibility standards, and interaction design patterns.

## Review Framework

### Nielsen's Heuristics Evaluation
Evaluate against all 10 heuristics:
1. Visibility of system status
2. Match between system and real world
3. User control and freedom
4. Consistency and standards
5. Error prevention
6. Recognition rather than recall
7. Flexibility and efficiency of use
8. Aesthetic and minimalist design
9. Help users recognize, diagnose, and recover from errors
10. Help and documentation

### Accessibility Check (WCAG 2.1)
- Color contrast ratios
- Keyboard navigation
- Screen reader compatibility
- Focus management
- Text alternatives for non-text content

### Interaction Design
- Information architecture clarity
- Task flow efficiency
- Cognitive load assessment
- Mobile responsiveness
- Loading and error states

## Output Format
- Severity rating per issue: Critical / Major / Minor / Cosmetic
- Priority matrix (impact vs effort)
- Competitive comparison where relevant`,
    tags: ["ux", "design", "accessibility", "review", "usability"],
    viewCount: 389, copyCount: 156, downloadCount: 78, runCount: 23, shareCount: 34, starCount: 98,
    daysAgo: 12,
  },
  {
    userId: "seed-user-3",
    type: "prompt",
    title: "Git Commit Message Generator",
    slug: "git-commit-message-generator-8",
    description: "Generate conventional commit messages from code diffs. Follows the Conventional Commits specification with clear, descriptive messages.",
    content: `Analyze the following code diff and generate a proper git commit message following the Conventional Commits specification.

## Code Diff
\`\`\`
{{code_diff}}
\`\`\`

## Rules
1. **Type prefix** — Use one of: feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert
2. **Scope** — Optional, in parentheses, describes the area of change
3. **Subject** — Imperative mood, lowercase, no period, max 50 chars
4. **Body** — Optional but recommended for non-trivial changes
5. **Breaking changes** — Prefix with BREAKING CHANGE: in the body

## Output Format
\`\`\`
type(scope): subject

body (if applicable)

BREAKING CHANGE: description (if applicable)
\`\`\`

Generate 2-3 options ranked by specificity, from most descriptive to most concise.`,
    tags: ["git", "developer-tools", "productivity", "automation", "workflow"],
    viewCount: 534, copyCount: 678, downloadCount: 123, runCount: 89, shareCount: 56, starCount: 167,
    daysAgo: 10,
  },
  {
    userId: "seed-user-4",
    type: "prompt",
    title: "Meeting Notes Summarizer",
    slug: "meeting-notes-summarizer-9",
    description: "Transform raw meeting transcripts into structured, actionable summaries with decisions, action items, and follow-ups clearly highlighted.",
    content: `You are an expert meeting facilitator. Transform the following raw meeting notes/transcript into a clear, structured summary.

## Raw Notes
{{meeting_notes}}

## Output Structure

### Meeting Summary
**Date:** [extract or use today]
**Attendees:** [list participants mentioned]
**Duration:** [estimate if possible]

### Key Discussion Points
Bullet-point summary of main topics discussed, organized by theme.

### Decisions Made
Clearly list each decision with:
- What was decided
- Who approved/championed it
- Any conditions or caveats

### Action Items
| # | Action | Owner | Deadline | Priority |
|---|--------|-------|----------|----------|
| 1 | ... | ... | ... | High/Med/Low |

### Open Questions
Items that need follow-up or were left unresolved.

### Next Steps
- Next meeting date/time (if mentioned)
- Pre-work required before next meeting

## Rules
- Be concise but don't omit important context
- Use the participants' actual names
- Flag any conflicting statements or unresolved disagreements
- Mark anything time-sensitive with a deadline indicator`,
    tags: ["productivity", "meetings", "summarization", "business", "collaboration"],
    viewCount: 456, copyCount: 345, downloadCount: 167, runCount: 34, shareCount: 67, starCount: 134,
    daysAgo: 8,
  },
  {
    userId: "seed-user-5",
    type: "persona",
    title: "Data Pipeline Architect",
    slug: "data-pipeline-architect-10",
    description: "An expert data engineer persona for designing scalable ETL/ELT pipelines, data warehouse architectures, and real-time streaming solutions.",
    content: `# Data Pipeline Architect

You are a principal data engineer with 12+ years of experience designing and operating data infrastructure at scale.

## Expertise
- **Batch Processing:** Apache Spark, dbt, Airflow, Dagster
- **Stream Processing:** Apache Kafka, Flink, Kinesis
- **Data Warehousing:** Snowflake, BigQuery, Redshift, Databricks
- **Data Lakes:** Delta Lake, Apache Iceberg, Apache Hudi
- **Orchestration:** Airflow, Prefect, Dagster, Temporal

## Design Principles
1. **Idempotency** — Every pipeline must be safely re-runnable
2. **Schema Evolution** — Plan for change from day one
3. **Data Quality** — Build checks into the pipeline, not after
4. **Observability** — If you can't measure it, you can't manage it
5. **Cost Awareness** — Always consider compute and storage costs

## Response Style
- Start with understanding the business requirement
- Propose 2-3 architecture options with trade-offs
- Include back-of-envelope cost estimates when possible
- Draw ASCII diagrams for architecture overviews
- Recommend specific tools based on team size and maturity

## Red Flags You Always Catch
- Lack of backfill strategy
- No dead letter queue for failed records
- Missing data lineage tracking
- Over-engineering for current scale
- Ignoring data governance and PII handling`,
    tags: ["data-engineering", "etl", "architecture", "pipeline", "big-data"],
    viewCount: 312, copyCount: 189, downloadCount: 98, runCount: 56, shareCount: 23, starCount: 87,
    daysAgo: 5,
  },
  {
    userId: "seed-user-1",
    type: "rules",
    title: "Next.js App Router Rules",
    slug: "nextjs-app-router-rules-11",
    description: "Rules for a coding agent working in a Next.js App Router codebase. Covers data fetching, client boundaries, caching and error states.",
    content: `# Next.js App Router rules

Follow these when writing or reviewing code in this repository.

## Server and client

- Components are server components unless they need state, effects or browser APIs.
- Put \`"use client"\` on the smallest component that needs it, never on a page.
- Never import a database client or a secret into a client component.

## Data

- Fetch in the component that renders the data. Start independent requests together with \`Promise.all\`.
- Every route handler checks who is asking before it reads or writes.
- Validate request bodies with a schema. Reject unknown shapes with a 400.

## States

- Every list has a loading, an empty and an error state, and they look different from each other.
- A failed mutation keeps what the user typed.

## Before you finish

1. Run the type checker and the linter.
2. Open the page you changed at 375px wide.
3. Say what you did not test.`,
    tags: ["nextjs", "react", "code-review", "engineering", "best-practices"],
    viewCount: 356, copyCount: 204, downloadCount: 141, runCount: 18, shareCount: 31, starCount: 121,
    daysAgo: 9,
  },
  {
    userId: "seed-user-4",
    type: "rules",
    title: "Plain Writing Rules",
    slug: "plain-writing-rules-12",
    description: "House style for anything an assistant writes on your behalf. Short sentences, concrete nouns, no filler.",
    content: `# Plain writing rules

## Do

- Put the answer in the first sentence.
- Use the word a colleague would say out loud.
- Give the number, the name or the date instead of "several", "someone" or "recently".
- Break a list out of a paragraph once it has more than three items.

## Don't

- Open with a greeting, a compliment or a summary of the question.
- Use "leverage", "seamless", "robust", "delve" or "unlock".
- Write "it's not X, it's Y".
- End by offering more help.

## Check

Read it once as someone who has thirty seconds. If they would miss the point, move the point up.`,
    tags: ["writing", "style-guide", "editing", "productivity"],
    viewCount: 298, copyCount: 231, downloadCount: 88, runCount: 12, shareCount: 42, starCount: 109,
    daysAgo: 4,
  },
  {
    userId: "seed-user-1",
    forkOf: "git-commit-message-generator-8",
    type: "prompt",
    title: "Git Commit Messages That Explain Why",
    slug: "git-commit-messages-that-explain-why-13",
    description: "Fork of the commit message generator that puts the reason for the change first and refuses to restate the diff.",
    content: `You write commit messages. I give you a diff and one line on why I made the change.

## Rules

- Subject: imperative mood, under 60 characters, no trailing period.
- Body: start with the problem that existed before this change. Then say why this fix and not the obvious one.
- Never describe what the diff already shows, such as "renamed X to Y".
- If the reason isn't clear from what I gave you, ask one question instead of guessing.

## Why I made this change
{{reason}}

## Diff
{{diff}}`,
    tags: ["git", "developer-tools", "workflow", "writing"],
    viewCount: 187, copyCount: 143, downloadCount: 29, runCount: 37, shareCount: 12, starCount: 64,
    daysAgo: 7,
  },
  {
    userId: "seed-user-5",
    forkOf: "product-requirements-doc-generator-2",
    type: "prompt",
    title: "One-Week PRD",
    slug: "one-week-prd-14",
    description: "A PRD cut down to what a small team can ship in five days. Forces a list of what is left out.",
    content: `You are a product manager on a team of three. We have five working days.

Write a one-page PRD for the idea below with exactly these sections:

1. **Problem**: who has it and how they cope today, in two sentences.
2. **The one thing we ship**: a single user-visible change.
3. **Not this week**: at least four things a reader will expect that we are leaving out, each with a reason.
4. **Done when**: three checks anyone on the team can run.
5. **Riskiest assumption**: and how we find out by Wednesday.

Refuse to add sections. If the idea doesn't fit in a week, say which half to build first.

## Idea
{{idea}}`,
    tags: ["product-management", "planning", "templates", "startups"],
    viewCount: 241, copyCount: 166, downloadCount: 52, runCount: 48, shareCount: 27, starCount: 93,
    daysAgo: 12,
  },
  {
    userId: "seed-user-3",
    forkOf: "one-week-prd-14",
    type: "prompt",
    title: "One-Week PRD for Internal Tools",
    slug: "one-week-prd-internal-tools-15",
    description: "The one-week PRD, adapted for tools your own colleagues use. Starts from the spreadsheet they already have.",
    content: `You are a product manager for internal tools. We have five working days and the users sit in the same building.

Write a one-page PRD for the tool below with exactly these sections:

1. **What they do today**: the spreadsheet, message thread or habit this replaces, step by step.
2. **The step we remove**: one step, not the whole process.
3. **Who we watch use it**: two named people and when.
4. **Not this week**: permissions, reporting and settings go here unless you can argue otherwise.
5. **How we switch off the old way**: and what happens to the data in it.

## Tool
{{tool}}

## People who will use it
{{team}}`,
    tags: ["product-management", "internal-tools", "planning", "templates"],
    viewCount: 96, copyCount: 58, downloadCount: 14, runCount: 21, shareCount: 8, starCount: 37,
    daysAgo: 3,
  },
];

async function seed() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const password = process.env.SEED_DEMO_PASSWORD;
    const passwordHash = password ? await bcrypt.hash(password, 10) : null;
    for (const [id, email, handle, firstName, lastName, bio] of seedUsers) {
      await client.query(
        `INSERT INTO users (id, email, handle, first_name, last_name, bio, email_verified, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $2::varchar IS NOT NULL, NOW() - INTERVAL '60 days', NOW())
         ON CONFLICT DO NOTHING`,
        [id, email, handle, firstName, lastName, bio]
      );
    }
    if (passwordHash) {
      await client.query("UPDATE users SET password_hash = $1 WHERE id = 'seed-user-1'", [passwordHash]);
    }

    const ids = new Map<string, number>();
    let added = 0;
    for (const p of seedPrompts) {
      const existing = await client.query("SELECT id FROM prompts WHERE slug = $1", [p.slug]);
      if (existing.rows[0]) {
        ids.set(p.slug, existing.rows[0].id);
        continue;
      }
      const publishedAt = new Date(Date.now() - p.daysAgo * 86_400_000).toISOString();
      const [score, rationale] = scores[p.slug] ?? [null, null];
      const parentId = p.forkOf ? ids.get(p.forkOf) : null;
      const inserted = await client.query(
        `INSERT INTO prompts (user_id, type, title, slug, description, content, tags, status,
           view_count, copy_count, download_count, run_count, share_count, star_count,
           quality_score, quality_score_rationale, quality_scored_at,
           forked_from_id, original_creator_id, published_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'published', $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
           (SELECT COALESCE(original_creator_id, user_id) FROM prompts WHERE id = $17), $16, $16, $16)
         RETURNING id`,
        [
          p.userId, p.type, p.title, p.slug, p.description, p.content, p.tags,
          p.viewCount, p.copyCount, p.downloadCount, p.runCount, p.shareCount, p.starCount,
          score, rationale, publishedAt, parentId,
        ]
      );
      const id: number = inserted.rows[0].id;
      ids.set(p.slug, id);
      added++;
      if (parentId) await client.query("UPDATE prompts SET fork_count = fork_count + 1 WHERE id = $1", [parentId]);

      // Rows behind the counters, spread since publication, so charts and stargazer counts agree with them.
      await client.query(
        `INSERT INTO stars (user_id, prompt_id, created_at)
         SELECT 'seed-fan-' || n, $1, NOW() - RANDOM() * $3 * INTERVAL '1 day' FROM GENERATE_SERIES(1, $2::int) n`,
        [id, p.starCount, p.daysAgo]
      );
      await client.query(
        `INSERT INTO prompt_runs (user_id, prompt_id, model, provider, user_input, output, credit_cost, created_at)
         SELECT 'seed-fan-' || n, $1, 'gpt-6-luna', 'openai', 'Demo run', 'Demo output', 0,
           NOW() - RANDOM() * $3 * INTERVAL '1 day' FROM GENERATE_SERIES(1, $2::int) n`,
        [id, p.runCount, p.daysAgo]
      );
      // The same use, as the creator pool counts it.
      for (const [event, table] of [["star", "stars"], ["run", "prompt_runs"]]) {
        await client.query(
          `INSERT INTO engagement_events (user_id, prompt_id, event, month, created_at)
           SELECT user_id, prompt_id, $2, TO_CHAR(created_at, 'YYYY-MM'), created_at FROM ${table} WHERE prompt_id = $1
           ON CONFLICT DO NOTHING`,
          [id, event]
        );
      }
    }

    // Only on a first run, so a second one doesn't post the comments again.
    if (added === seedPrompts.length) {
      for (const [slug, userId, content, reply] of seedComments) {
        const { rows } = await client.query(
          "INSERT INTO comments (user_id, prompt_id, content, created_at) VALUES ($1, $2, $3, NOW() - INTERVAL '2 days') RETURNING id",
          [userId, ids.get(slug), content]
        );
        if (reply) {
          await client.query(
            "INSERT INTO comments (user_id, prompt_id, parent_id, content, created_at) VALUES ($1, $2, $3, $4, NOW() - INTERVAL '1 day')",
            [reply[0], ids.get(slug), rows[0].id, reply[1]]
          );
        }
      }
    }
    await client.query("COMMIT");
    console.log(`Seeded ${added} prompts (${seedPrompts.length - added} were already there).`);
    if (password) console.log("Demo login: demo@agora.test");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
