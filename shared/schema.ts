import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  serial,
  integer,
  timestamp,
  index,
  jsonb,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export { sessions, users } from "./models/auth";
export type { User, UpsertUser } from "./models/auth";
export { conversations, messages } from "./models/chat";
export type { Conversation, Message } from "./models/chat";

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
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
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
    index("idx_stars_user_prompt").on(table.userId, table.promptId),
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
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_comments_prompt_id").on(table.promptId),
  ]
);

export const collections = pgTable("collections", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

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
    index("idx_collection_items").on(table.collectionId, table.promptId),
  ]
);

export const insertPromptSchema = createInsertSchema(prompts).omit({
  id: true,
  viewCount: true,
  copyCount: true,
  downloadCount: true,
  runCount: true,
  shareCount: true,
  starCount: true,
  createdAt: true,
  updatedAt: true,
  publishedAt: true,
});

export const insertCommentSchema = createInsertSchema(comments).omit({
  id: true,
  createdAt: true,
});

export const insertCollectionSchema = createInsertSchema(collections).omit({
  id: true,
  createdAt: true,
});

export type Prompt = typeof prompts.$inferSelect;
export type InsertPrompt = z.infer<typeof insertPromptSchema>;
export type Star = typeof stars.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;
export type Collection = typeof collections.$inferSelect;
export type InsertCollection = z.infer<typeof insertCollectionSchema>;
export type CollectionItem = typeof collectionItems.$inferSelect;
