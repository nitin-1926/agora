/**
 * Tables from earlier versions. Nothing in the app reads or writes them.
 *
 * They stay declared because `drizzle-kit push` drops any table it can't find in the
 * schema, along with its data (and `tablesFilter` still tries to drop their sequences).
 * Delete this file once no database you care about has them.
 */
import { sql } from "drizzle-orm";
import { index, integer, jsonb, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { promptRuns } from "../schema";

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);

export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const runComparisons = pgTable("run_comparisons", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  title: varchar("title", { length: 200 }).notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const comparisonRuns = pgTable(
  "comparison_runs",
  {
    id: serial("id").primaryKey(),
    comparisonId: integer("comparison_id").notNull().references(() => runComparisons.id, { onDelete: "cascade" }),
    runId: integer("run_id").notNull().references(() => promptRuns.id, { onDelete: "cascade" }),
  },
  (table) => [index("idx_comparison_runs").on(table.comparisonId)]
);
