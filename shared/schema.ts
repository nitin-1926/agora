import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  serial,
  integer,
  timestamp,
  index,
  uniqueIndex,
  jsonb,
  boolean,
  primaryKey,
} from "drizzle-orm/pg-core";
import { z } from "zod";

export { users, emailVerificationChallenges } from "./models/auth";
export type { User } from "./models/auth";

export const prompts = pgTable(
  "prompts",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id").notNull(),
    type: varchar("type", { length: 20 }).notNull().default("prompt"),
    title: varchar("title", { length: 200 }).notNull(),
    slug: varchar("slug", { length: 250 }).notNull(),
    description: text("description").notNull().default(""),
    content: text("content").notNull().default(""),
    coverImage: text("cover_image"),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
    forkedFromId: integer("forked_from_id"),
    originalCreatorId: varchar("original_creator_id"),
    forkCount: integer("fork_count").notNull().default(0),
    qualityScore: integer("quality_score"),
    qualityScoreRationale: text("quality_score_rationale"),
    qualityScoredAt: timestamp("quality_scored_at"),
    viewCount: integer("view_count").notNull().default(0),
    copyCount: integer("copy_count").notNull().default(0),
    downloadCount: integer("download_count").notNull().default(0),
    runCount: integer("run_count").notNull().default(0),
    shareCount: integer("share_count").notNull().default(0),
    starCount: integer("star_count").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    publishedAt: timestamp("published_at"),
  },
  (table) => [
    index("idx_prompts_user_id").on(table.userId),
    index("idx_prompts_status").on(table.status),
    index("idx_prompts_type").on(table.type),
    index("idx_prompts_slug").on(table.slug),
    index("idx_prompts_forked_from").on(table.forkedFromId),
    index("idx_prompts_quality_score").on(table.qualityScore),
  ]
);

export const stars = pgTable(
  "stars",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id").notNull(),
    promptId: integer("prompt_id")
      .notNull()
      .references(() => prompts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_stars_user_prompt").on(table.userId, table.promptId),
    index("idx_stars_prompt").on(table.promptId),
  ]
);

export const comments = pgTable(
  "comments",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id").notNull(),
    promptId: integer("prompt_id")
      .notNull()
      .references(() => prompts.id, { onDelete: "cascade" }),
    parentId: integer("parent_id"),
    content: text("content").notNull(),
    isDeleted: boolean("is_deleted").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_comments_prompt_id").on(table.promptId),
  ]
);

export const collections = pgTable(
  "collections",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id").notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_collections_user").on(table.userId),
    uniqueIndex("uq_collections_default").on(table.userId).where(sql`${table.isDefault}`),
  ]
);

export const collectionItems = pgTable(
  "collection_items",
  {
    id: serial("id").primaryKey(),
    collectionId: integer("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    promptId: integer("prompt_id")
      .notNull()
      .references(() => prompts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_collection_items").on(table.collectionId, table.promptId),
  ]
);

export const promptRuns = pgTable(
  "prompt_runs",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id").notNull(),
    promptId: integer("prompt_id").references(() => prompts.id, { onDelete: "set null" }),
    collectionId: integer("collection_id").references(() => collections.id, { onDelete: "set null" }),
    model: varchar("model", { length: 50 }).notNull(),
    provider: varchar("provider", { length: 20 }).notNull(),
    userInput: text("user_input").notNull(),
    systemPrompt: text("system_prompt").notNull().default(""),
    output: text("output").notNull().default(""),
    scores: jsonb("scores").$type<{ relevance: number; coherence: number; helpfulness: number } | null>(),
    tokenCount: integer("token_count").notNull().default(0),
    creditCost: integer("credit_cost").notNull().default(0),
    latencyMs: integer("latency_ms").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_prompt_runs_user").on(table.userId),
    index("idx_prompt_runs_prompt").on(table.promptId),
  ]
);

export const creditTransactions = pgTable(
  "credit_transactions",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id").notNull(),
    type: varchar("type", { length: 20 }).notNull(),
    amount: integer("amount").notNull(),
    description: text("description").notNull().default(""),
    stripePaymentId: varchar("stripe_payment_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_credit_transactions_user").on(table.userId),
  ]
);

export const userCredits = pgTable("user_credits", {
  userId: varchar("user_id").primaryKey(),
  balance: integer("balance").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const payouts = pgTable(
  "payouts",
  {
    id: serial("id").primaryKey(),
    userId: varchar("user_id").notNull(),
    amount: integer("amount").notNull(),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    stripeTransferId: varchar("stripe_transfer_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    processedAt: timestamp("processed_at"),
  },
  (table) => [
    index("idx_payouts_user").on(table.userId),
  ]
);

/** One row per person, prompt, kind of use and calendar month: what the creator pool is shared by. */
export const engagementEvents = pgTable(
  "engagement_events",
  {
    userId: varchar("user_id").notNull(),
    promptId: integer("prompt_id")
      .notNull()
      .references(() => prompts.id, { onDelete: "cascade" }),
    event: varchar("event", { length: 20 }).notNull(),
    month: varchar("month", { length: 7 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.promptId, table.event, table.month] }),
    index("idx_engagement_events_month").on(table.month, table.promptId),
  ]
);

/** Months whose pool has been shared out. The key makes sure each is paid once. */
export const creatorPools = pgTable("creator_pools", {
  month: varchar("month", { length: 7 }).primaryKey(),
  pool: integer("pool").notNull(),
  settledAt: timestamp("settled_at").defaultNow().notNull(),
});

/** Visitors' own provider keys, encrypted by `server/user-keys.ts`. */
export const userApiKeys = pgTable(
  "user_api_keys",
  {
    userId: varchar("user_id").notNull(),
    provider: varchar("provider", { length: 20 }).notNull(),
    sealedKey: text("sealed_key").notNull(),
    lastFour: varchar("last_four", { length: 4 }).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.provider] })]
);

/** Fixed-window counters behind `server/rate-limit.ts`. */
export const rateLimits = pgTable("rate_limits", {
  key: varchar("key", { length: 200 }).primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at").notNull(),
});

export type Prompt = typeof prompts.$inferSelect;
export type InsertPrompt = typeof prompts.$inferInsert;
export type Comment = typeof comments.$inferSelect;
export type InsertComment = typeof comments.$inferInsert;
export type Collection = typeof collections.$inferSelect;
export type PromptRun = typeof promptRuns.$inferSelect;
export type InsertPromptRun = z.infer<typeof insertPromptRunSchema>;
export type CreditTransaction = typeof creditTransactions.$inferSelect;
export type Payout = typeof payouts.$inferSelect;