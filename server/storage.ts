import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gt,
  gte,
  lt,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import {
  ENGAGEMENT_POINTS,
  MIN_PEOPLE,
  MONTHLY_POOL,
  monthOf,
  sharePool,
  type EngagementEvent,
} from "@shared/economy";
import {
  collectionItems,
  collections,
  comments,
  creatorPools,
  creditTransactions,
  engagementEvents,
  payouts,
  promptRuns,
  prompts,
  stars,
  userCredits,
  users,
  type Collection,
  type Comment,
  type CreditTransaction,
  type InsertComment,
  type InsertPrompt,
  type InsertPromptRun,
  type Payout,
  type Prompt,
  type PromptRun,
  type User,
} from "@shared/schema";
import type {
  CommentWithUser,
  Earnings,
  LineageNode,
  PromptCard,
  PromptDetail,
  PublicUser,
  RunHistoryItem,
  SelfUser,
  TopCreator,
  UserStats,
} from "@shared/types";
import { db } from "./db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const WELCOME_CREDITS = 20;

/** The latest month this process knows has no older pool left to share out. */
let settledUpTo = "";

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "untitled"
  );
}

export function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/* ---------- column sets ---------- */

/** Uploaded avatars are stored inline; lists link to them instead of carrying the bytes. */
const avatarUrl = sql<string | null>`CASE WHEN LEFT(${users.profileImageUrl}, 5) = 'data:'
  THEN '/api/users/' || ${users.id} || '/avatar?v=' || COALESCE(EXTRACT(EPOCH FROM ${users.updatedAt})::bigint, 0)
  ELSE ${users.profileImageUrl} END`;

const authorColumns = {
  id: users.id,
  handle: users.handle,
  firstName: users.firstName,
  lastName: users.lastName,
  profileImageUrl: avatarUrl,
};

const publicUserColumns = {
  ...authorColumns,
  bio: users.bio,
  bannerUrl: users.bannerUrl,
  createdAt: users.createdAt,
};

const coverUrl = sql<string | null>`CASE WHEN LEFT(${prompts.coverImage}, 5) = 'data:'
  THEN '/api/prompts/' || ${prompts.id} || '/cover?v=' || EXTRACT(EPOCH FROM ${prompts.updatedAt})::bigint
  END`;

const {
  content: _content,
  coverImage: _coverImage,
  qualityScoreRationale: _rationale,
  qualityScoredAt: _scoredAt,
  ...listColumns
} = getTableColumns(prompts);

const cardColumns = {
  ...listColumns,
  excerpt: sql<string>`LEFT(${prompts.content}, 320)`,
  coverUrl,
};

const sum = (column: PgColumn) =>
  sql<number>`COALESCE(SUM(${column}), 0)`.mapWith(Number);

/* ---------- visibility ---------- */

/** The one rule for who may read a prompt: anyone if published, else its owner. */
const readableBy = (viewerId: string | null | undefined) =>
  viewerId
    ? or(eq(prompts.status, "published"), eq(prompts.userId, viewerId))!
    : eq(prompts.status, "published");

export type FeedQuery = {
  q?: string;
  type?: string;
  sort?: string;
  tag?: string;
  limit?: number;
  offset?: number;
};

class Storage {
  /* ---------- prompts ---------- */

  async getPromptById(id: number): Promise<Prompt | undefined> {
    const [prompt] = await db.select().from(prompts).where(eq(prompts.id, id));
    return prompt;
  }

  async getReadablePrompt(id: number, viewerId?: string | null): Promise<Prompt | undefined> {
    const [prompt] = await db
      .select()
      .from(prompts)
      .where(and(eq(prompts.id, id), readableBy(viewerId)));
    return prompt;
  }

  async getPromptDetail(id: number, viewerId?: string | null): Promise<PromptDetail | undefined> {
    const { coverImage: _omit, ...columns } = getTableColumns(prompts);
    const [row] = await db
      .select({ ...columns, coverUrl, author: authorColumns })
      .from(prompts)
      .leftJoin(users, eq(users.id, prompts.userId))
      .where(and(eq(prompts.id, id), readableBy(viewerId)));
    if (!row) return undefined;

    const node = { id: prompts.id, title: prompts.title, userId: prompts.userId, author: authorColumns };
    const [parents, forks, origins] = await Promise.all([
      row.forkedFromId
        ? db
            .select(node)
            .from(prompts)
            .leftJoin(users, eq(users.id, prompts.userId))
            .where(and(eq(prompts.id, row.forkedFromId), eq(prompts.status, "published")))
        : [],
      db
        .select(node)
        .from(prompts)
        .leftJoin(users, eq(users.id, prompts.userId))
        .where(and(eq(prompts.forkedFromId, id), eq(prompts.status, "published")))
        .orderBy(desc(prompts.starCount), desc(prompts.id))
        .limit(6),
      row.originalCreatorId
        ? db.select(authorColumns).from(users).where(eq(users.id, row.originalCreatorId))
        : [],
    ]);
    const toNode = ({ id, title, author }: (typeof forks)[number]): LineageNode => ({ id, title, author });
    const parent = parents[0];
    return {
      ...row,
      parent: parent ? toNode(parent) : null,
      origin: origins[0] && origins[0].id !== parent?.userId ? origins[0] : null,
      forks: forks.map(toNode),
    };
  }

  async listPrompts({ q, type, sort, tag, limit = 20, offset = 0 }: FeedQuery): Promise<PromptCard[]> {
    const where: SQL[] = [eq(prompts.status, "published")];
    if (q) {
      const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
      where.push(
        or(
          ilike(prompts.title, like),
          ilike(prompts.description, like),
          ilike(prompts.content, like),
          sql`array_to_string(${prompts.tags}, ' ') ILIKE ${like}`
        )!
      );
    }
    if (type && type !== "all") where.push(eq(prompts.type, type));
    if (tag) where.push(sql`${tag} = ANY(${prompts.tags})`);

    const orders: Record<string, SQL> = {
      newest: sql`${prompts.publishedAt} DESC NULLS LAST`,
      "top-rated": sql`${prompts.qualityScore} DESC NULLS LAST`,
      "most-starred": desc(prompts.starCount),
      "most-used": sql`${prompts.copyCount} + ${prompts.downloadCount} + ${prompts.runCount} DESC`,
    };
    // Engagement divided by age, so new work can overtake old favourites.
    const trending = sql`(${prompts.starCount} * 10 + ${prompts.forkCount} * 10 + ${prompts.runCount} * 5 + ${prompts.copyCount} * 3 + ${prompts.downloadCount} * 3 + ${prompts.viewCount})
      / POWER(EXTRACT(EPOCH FROM (NOW() AT TIME ZONE 'utc' - COALESCE(${prompts.publishedAt}, ${prompts.createdAt}))) / 86400 + 2, 0.8) DESC`;

    return db
      .select({ ...cardColumns, author: authorColumns })
      .from(prompts)
      .leftJoin(users, eq(users.id, prompts.userId))
      .where(and(...where))
      .orderBy(orders[sort ?? ""] ?? trending, desc(prompts.id))
      .limit(limit)
      .offset(offset);
  }

  /** The most forked original, then its best forks, then theirs. Empty until something is forked. */
  async getShowcaseLineage(): Promise<PromptCard[]> {
    const cards = (where: SQL, limit: number) =>
      db
        .select({ ...cardColumns, author: authorColumns })
        .from(prompts)
        .leftJoin(users, eq(users.id, prompts.userId))
        .where(and(where, eq(prompts.status, "published")))
        .orderBy(desc(prompts.forkCount), desc(prompts.starCount), desc(prompts.id))
        .limit(limit);
    const [root] = await cards(and(isNull(prompts.forkedFromId), gt(prompts.forkCount, 0))!, 1);
    if (!root) return [];
    const forks = await cards(eq(prompts.forkedFromId, root.id), 3);
    const nested = forks.length ? await cards(inArray(prompts.forkedFromId, forks.map((f) => f.id)), 2) : [];
    return [root, ...forks, ...nested];
  }

  async getPromptsByUserId(userId: string, includeDrafts = false): Promise<PromptCard[]> {
    return db
      .select({ ...cardColumns, author: authorColumns })
      .from(prompts)
      .leftJoin(users, eq(users.id, prompts.userId))
      .where(and(eq(prompts.userId, userId), includeDrafts ? undefined : eq(prompts.status, "published")))
      .orderBy(desc(prompts.createdAt), desc(prompts.id));
  }

  async listPublishedIds(): Promise<{ id: number; updatedAt: Date }[]> {
    return db
      .select({ id: prompts.id, updatedAt: prompts.updatedAt })
      .from(prompts)
      .where(eq(prompts.status, "published"))
      .orderBy(desc(prompts.id))
      .limit(5000);
  }

  async createPrompt(prompt: InsertPrompt): Promise<Prompt> {
    const [created] = await db
      .insert(prompts)
      .values({ ...prompt, publishedAt: prompt.status === "published" ? new Date() : null })
      .returning();
    return created;
  }

  async updatePrompt(id: number, data: Partial<InsertPrompt>): Promise<Prompt | undefined> {
    const [updated] = await db
      .update(prompts)
      .set({
        ...data,
        updatedAt: new Date(),
        ...(data.status === "published" && {
          publishedAt: sql`COALESCE(${prompts.publishedAt}, NOW() AT TIME ZONE 'utc')`,
        }),
      })
      .where(eq(prompts.id, id))
      .returning();
    return updated;
  }

  async deletePrompt(prompt: Prompt): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.update(prompts).set({ forkedFromId: null }).where(eq(prompts.forkedFromId, prompt.id));
      if (prompt.forkedFromId) {
        await tx
          .update(prompts)
          .set({ forkCount: sql`GREATEST(${prompts.forkCount} - 1, 0)` })
          .where(eq(prompts.id, prompt.forkedFromId));
      }
      await tx.delete(prompts).where(eq(prompts.id, prompt.id));
    });
  }

  async forkPrompt(userId: string, source: Prompt): Promise<Prompt> {
    return db.transaction(async (tx) => {
      const [created] = await tx
        .insert(prompts)
        .values({
          userId,
          type: source.type,
          title: source.title,
          slug: `${slugify(source.title)}-fork-${Date.now().toString(36)}`,
          description: source.description,
          content: source.content,
          coverImage: source.coverImage,
          tags: source.tags,
          status: "draft",
          forkedFromId: source.id,
          originalCreatorId: source.originalCreatorId || source.userId,
        })
        .returning();
      await tx
        .update(prompts)
        .set({ forkCount: sql`${prompts.forkCount} + 1` })
        .where(eq(prompts.id, source.id));
      await this.engage(userId, [source.id], "fork", tx);
      return created;
    });
  }

  /** Stores the score only if the text that was scored is still the current text. */
  async setPromptQualityScore(scored: Prompt, score: number, rationale: string): Promise<void> {
    await db
      .update(prompts)
      .set({ qualityScore: score, qualityScoreRationale: rationale, qualityScoredAt: new Date() })
      .where(
        and(
          eq(prompts.id, scored.id),
          eq(prompts.title, scored.title),
          eq(prompts.description, scored.description),
          eq(prompts.content, scored.content)
        )
      );
  }

  async trackEngagement(
    promptId: number,
    event: "view" | "copy" | "download" | "run" | "share"
  ): Promise<void> {
    const key = `${event}Count` as const;
    await db
      .update(prompts)
      .set({ [key]: sql`${prompts[key]} + 1` })
      .where(and(eq(prompts.id, promptId), eq(prompts.status, "published")));
  }

  /**
   * Notes that a signed-in person used these prompts this month, which is what creators earn by.
   * Once per person, prompt and kind; an author's own use and drafts don't count.
   */
  async engage(userId: string, promptIds: number[], event: EngagementEvent, tx: Tx | typeof db = db): Promise<void> {
    if (promptIds.length === 0) return;
    await tx.execute(sql`
      INSERT INTO ${engagementEvents} (user_id, prompt_id, event, month)
      SELECT ${userId}, ${prompts.id}, ${event}, ${monthOf(new Date())} FROM ${prompts}
      WHERE ${inArray(prompts.id, promptIds)} AND ${eq(prompts.status, "published")} AND ${ne(prompts.userId, userId)}
      ON CONFLICT DO NOTHING
    `);
  }

  /* ---------- stars ---------- */

  /**
   * Stars or unstars prompts and keeps the counter and the Favourites collection
   * in step. Counters move only by the rows that really changed.
   */
  private async setStars(tx: Tx, userId: string, promptIds: number[], starred: boolean) {
    if (promptIds.length === 0) return;
    const favourites = await this.favouritesIn(tx, userId);
    const changed = starred
      ? await tx
          .insert(stars)
          .values(promptIds.map((promptId) => ({ userId, promptId })))
          .onConflictDoNothing()
          .returning({ id: stars.promptId })
      : await tx
          .delete(stars)
          .where(and(eq(stars.userId, userId), inArray(stars.promptId, promptIds)))
          .returning({ id: stars.promptId });
    const ids = [...new Set(changed.map((c) => c.id))];
    if (ids.length > 0) {
      await tx
        .update(prompts)
        .set({
          starCount: starred
            ? sql`${prompts.starCount} + 1`
            : sql`GREATEST(${prompts.starCount} - 1, 0)`,
        })
        .where(inArray(prompts.id, ids));
    }
    if (starred) {
      await this.engage(userId, ids, "star", tx);
      await tx
        .insert(collectionItems)
        .values(promptIds.map((promptId) => ({ collectionId: favourites.id, promptId })))
        .onConflictDoNothing();
    } else {
      await tx.delete(engagementEvents).where(
        and(
          eq(engagementEvents.userId, userId),
          inArray(engagementEvents.promptId, promptIds),
          eq(engagementEvents.event, "star"),
          eq(engagementEvents.month, monthOf(new Date()))
        )
      );
      await tx
        .delete(collectionItems)
        .where(and(eq(collectionItems.collectionId, favourites.id), inArray(collectionItems.promptId, promptIds)));
    }
  }

  async toggleStar(userId: string, promptId: number): Promise<boolean> {
    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: stars.id })
        .from(stars)
        .where(and(eq(stars.userId, userId), eq(stars.promptId, promptId)));
      await this.setStars(tx, userId, [promptId], !existing);
      return !existing;
    });
  }

  /** Stars (or unstars) everything a creator has published. */
  async starAllByCreator(userId: string, creatorId: string, starred: boolean): Promise<void> {
    await db.transaction(async (tx) => {
      const rows = await tx
        .select({ id: prompts.id })
        .from(prompts)
        .where(and(eq(prompts.userId, creatorId), eq(prompts.status, "published")));
      await this.setStars(tx, userId, rows.map((r) => r.id), starred);
    });
  }

  async getUserStarredPromptIds(userId: string): Promise<number[]> {
    const rows = await db.select({ id: stars.promptId }).from(stars).where(eq(stars.userId, userId));
    return rows.map((r) => r.id);
  }

  /* ---------- comments ---------- */

  async getCommentsByPromptId(promptId: number): Promise<CommentWithUser[]> {
    const rows = await db
      .select({ ...getTableColumns(comments), user: authorColumns })
      .from(comments)
      .leftJoin(users, eq(comments.userId, users.id))
      .where(eq(comments.promptId, promptId))
      .orderBy(asc(comments.createdAt), asc(comments.id))
      .limit(200); // ponytail: the oldest 200, add paging if a thread ever gets there
    return rows.map((r) => (r.isDeleted ? { ...r, content: null, user: null, userId: null } : r));
  }

  async getCommentById(id: number): Promise<Comment | undefined> {
    const [comment] = await db.select().from(comments).where(eq(comments.id, id));
    return comment;
  }

  async createComment(comment: InsertComment): Promise<Comment> {
    const [created] = await db.insert(comments).values(comment).returning();
    await this.engage(comment.userId, [comment.promptId], "comment");
    return created;
  }

  /** Comments with replies keep their row so the thread still hangs together. */
  async deleteComment(id: number): Promise<void> {
    const [reply] = await db
      .select({ id: comments.id })
      .from(comments)
      .where(eq(comments.parentId, id))
      .limit(1);
    if (reply) await db.update(comments).set({ isDeleted: true }).where(eq(comments.id, id));
    else await db.delete(comments).where(eq(comments.id, id));
  }

  /* ---------- collections ---------- */

  private async favouritesIn(tx: Tx | typeof db, userId: string): Promise<Collection> {
    const mine = and(eq(collections.userId, userId), eq(collections.isDefault, true));
    const [existing] = await tx.select().from(collections).where(mine).orderBy(asc(collections.id));
    if (existing) return existing;
    const [created] = await tx
      .insert(collections)
      .values({ userId, name: "Favourites", isDefault: true })
      .onConflictDoNothing()
      .returning();
    if (created) return created;
    const [raced] = await tx.select().from(collections).where(mine);
    return raced;
  }

  async getCollectionsByUserId(
    userId: string,
    promptId?: number
  ): Promise<(Collection & { itemCount: number; hasPrompt: boolean })[]> {
    await this.favouritesIn(db, userId);
    return db
      .select({
        ...getTableColumns(collections),
        itemCount: count(collectionItems.id),
        hasPrompt: sql<boolean>`COALESCE(BOOL_OR(${collectionItems.promptId} = ${promptId ?? -1}), FALSE)`,
      })
      .from(collections)
      .leftJoin(collectionItems, eq(collectionItems.collectionId, collections.id))
      .where(eq(collections.userId, userId))
      .groupBy(collections.id)
      .orderBy(desc(collections.isDefault), desc(collections.createdAt), desc(collections.id));
  }

  async getCollectionById(id: number): Promise<Collection | undefined> {
    const [collection] = await db.select().from(collections).where(eq(collections.id, id));
    return collection;
  }

  async createCollection(userId: string, name: string): Promise<Collection> {
    const [created] = await db.insert(collections).values({ userId, name }).returning();
    return created;
  }

  async updateCollectionName(id: number, name: string): Promise<Collection> {
    const [updated] = await db.update(collections).set({ name }).where(eq(collections.id, id)).returning();
    return updated;
  }

  async deleteCollection(id: number): Promise<void> {
    await db.delete(collections).where(eq(collections.id, id));
  }

  async addToCollection(collectionId: number, promptId: number): Promise<void> {
    await db.insert(collectionItems).values({ collectionId, promptId }).onConflictDoNothing();
  }

  async removeFromCollection(collectionId: number, promptId: number): Promise<void> {
    await db
      .delete(collectionItems)
      .where(and(eq(collectionItems.collectionId, collectionId), eq(collectionItems.promptId, promptId)));
  }

  async getCollectionCards(collectionId: number, viewerId: string): Promise<PromptCard[]> {
    return db
      .select({ ...cardColumns, author: authorColumns })
      .from(collectionItems)
      .innerJoin(prompts, eq(prompts.id, collectionItems.promptId))
      .leftJoin(users, eq(users.id, prompts.userId))
      .where(and(eq(collectionItems.collectionId, collectionId), readableBy(viewerId)))
      .orderBy(desc(collectionItems.id));
  }

  async getCollectionContents(
    collectionId: number,
    viewerId: string
  ): Promise<Pick<Prompt, "id" | "title" | "content">[]> {
    return db
      .select({ id: prompts.id, title: prompts.title, content: prompts.content })
      .from(collectionItems)
      .innerJoin(prompts, eq(prompts.id, collectionItems.promptId))
      .where(and(eq(collectionItems.collectionId, collectionId), readableBy(viewerId)))
      .orderBy(asc(collectionItems.id));
  }

  /* ---------- users ---------- */

  async getUserById(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getSelf(id: string): Promise<SelfUser | undefined> {
    const [user] = await db
      .select({ ...publicUserColumns, email: users.email })
      .from(users)
      .where(eq(users.id, id));
    return user;
  }

  /** Looks a creator up by handle first, then by id. */
  async getPublicUser(slug: string): Promise<PublicUser | undefined> {
    const rows = await db
      .select(publicUserColumns)
      .from(users)
      .where(or(eq(users.handle, slug.toLowerCase()), eq(users.id, slug)));
    return rows.find((u) => u.handle === slug.toLowerCase()) ?? rows[0];
  }

  async updateUserProfile(
    userId: string,
    data: Partial<
      Pick<User, "handle" | "bio" | "bannerUrl" | "firstName" | "lastName" | "profileImageUrl">
    >
  ): Promise<void> {
    await db.update(users).set({ ...data, updatedAt: new Date() }).where(eq(users.id, userId));
  }

  async getUserStats(userId: string): Promise<UserStats> {
    const mine = and(eq(prompts.userId, userId), eq(prompts.status, "published"));
    const [[totals], [fans]] = await Promise.all([
      db
        .select({
          totalStars: sum(prompts.starCount),
          totalCopies: sum(prompts.copyCount),
          totalRuns: sum(prompts.runCount),
          totalViews: sum(prompts.viewCount),
          totalForks: sum(prompts.forkCount),
          promptCount: count(),
        })
        .from(prompts)
        .where(mine),
      db
        .select({ stargazers: sql<number>`COUNT(DISTINCT ${stars.userId})`.mapWith(Number) })
        .from(stars)
        .innerJoin(prompts, eq(prompts.id, stars.promptId))
        .where(mine),
    ]);
    return { ...totals, stargazers: fans.stargazers };
  }

  async getDashboardStats(userId: string) {
    const [stats, [drafts]] = await Promise.all([
      this.getUserStats(userId),
      db
        .select({ draftCount: count() })
        .from(prompts)
        .where(and(eq(prompts.userId, userId), eq(prompts.status, "draft"))),
    ]);
    return { ...stats, draftCount: drafts.draftCount };
  }

  async getTopCreators(limit = 5): Promise<TopCreator[]> {
    const totalStars = sum(prompts.starCount);
    return db
      .select({ ...authorColumns, bio: users.bio, totalStars, promptCount: count(prompts.id) })
      .from(users)
      .innerJoin(prompts, and(eq(prompts.userId, users.id), eq(prompts.status, "published")))
      .groupBy(users.id)
      .orderBy(desc(totalStars), asc(users.id))
      .limit(limit);
  }

  /** Published tags with how many prompts use each, most used first. */
  async getTags(limit = 40): Promise<{ tag: string; count: number }[]> {
    const result = await db.execute<{ tag: string; count: string }>(sql`
      SELECT tag, COUNT(*) AS count
      FROM prompts, UNNEST(tags) AS tag
      WHERE status = 'published'
      GROUP BY tag
      ORDER BY count DESC, tag
      LIMIT ${limit}
    `);
    return result.rows.map((r) => ({ tag: r.tag, count: Number(r.count) }));
  }

  /* ---------- runs ---------- */

  async createPromptRun(run: InsertPromptRun): Promise<PromptRun> {
    const [created] = await db.insert(promptRuns).values(run).returning();
    return created;
  }

  async updatePromptRun(id: number, data: Partial<InsertPromptRun>): Promise<void> {
    await db.update(promptRuns).set(data).where(eq(promptRuns.id, id));
  }

  async getRunsByUserId(userId: string, limit = 20, offset = 0): Promise<RunHistoryItem[]> {
    const { systemPrompt: _omit, ...columns } = getTableColumns(promptRuns);
    return db
      .select({ ...columns, promptTitle: prompts.title })
      .from(promptRuns)
      .leftJoin(prompts, and(eq(prompts.id, promptRuns.promptId), readableBy(userId)))
      .where(eq(promptRuns.userId, userId))
      .orderBy(desc(promptRuns.createdAt), desc(promptRuns.id))
      .limit(limit)
      .offset(offset);
  }

  /* ---------- credits ---------- */

  /** Creates the balance with its welcome credits on first use, and locks the row in a transaction. */
  private async lockCredits(tx: Tx, userId: string): Promise<number> {
    const [created] = await tx
      .insert(userCredits)
      .values({ userId, balance: WELCOME_CREDITS })
      .onConflictDoNothing()
      .returning();
    if (created) {
      await tx.insert(creditTransactions).values({
        userId,
        type: "bonus",
        amount: WELCOME_CREDITS,
        description: "Welcome bonus credits",
      });
    }
    const [row] = await tx.select().from(userCredits).where(eq(userCredits.userId, userId)).for("update");
    return row.balance;
  }

  /** The only place a balance changes: balance and ledger move together or not at all. */
  private async moveCredits(tx: Tx, userId: string, amount: number, type: string, description: string) {
    await tx
      .update(userCredits)
      .set({ balance: sql`${userCredits.balance} + ${amount}`, updatedAt: new Date() })
      .where(eq(userCredits.userId, userId));
    await tx.insert(creditTransactions).values({ userId, type, amount, description });
  }

  async getCreditBalance(userId: string): Promise<number> {
    const [row] = await db.select().from(userCredits).where(eq(userCredits.userId, userId));
    return row ? row.balance : db.transaction((tx) => this.lockCredits(tx, userId));
  }

  async addCredits(userId: string, amount: number, type: string, description: string): Promise<void> {
    await db.transaction(async (tx) => {
      await this.lockCredits(tx, userId);
      await this.moveCredits(tx, userId, amount, type, description);
    });
  }

  /** Returns false, and changes nothing, when the balance is too low. */
  async deductCredits(userId: string, amount: number, description: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      if ((await this.lockCredits(tx, userId)) < amount) return false;
      await this.moveCredits(tx, userId, -amount, "usage", description);
      return true;
    });
  }

  /** Beta packs are free, so each account gets each pack once. */
  async claimPack(userId: string, amount: number, description: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      await this.lockCredits(tx, userId);
      const [claimed] = await tx
        .select({ id: creditTransactions.id })
        .from(creditTransactions)
        .where(
          and(
            eq(creditTransactions.userId, userId),
            eq(creditTransactions.type, "purchase"),
            eq(creditTransactions.description, description)
          )
        );
      if (claimed) return false;
      await this.moveCredits(tx, userId, amount, "purchase", description);
      return true;
    });
  }

  async getCreditHistory(userId: string, limit = 50): Promise<CreditTransaction[]> {
    return db
      .select()
      .from(creditTransactions)
      .where(eq(creditTransactions.userId, userId))
      .orderBy(desc(creditTransactions.createdAt), desc(creditTransactions.id))
      .limit(limit);
  }

  async getCreatorEarnings(userId: string, tx: Tx | typeof db = db): Promise<number> {
    const [row] = await tx
      .select({ total: sum(creditTransactions.amount) })
      .from(creditTransactions)
      .where(and(eq(creditTransactions.userId, userId), eq(creditTransactions.type, "earning")));
    return row.total;
  }

  /* ---------- creator pool ---------- */

  /** Points per creator for a month, from published prompts that enough people used. */
  private async poolScores(month: string, tx: Tx | typeof db = db): Promise<{ creator: string; score: number }[]> {
    const points = sql`CASE ${engagementEvents.event} ${sql.join(
      Object.entries(ENGAGEMENT_POINTS).map(([event, value]) => sql`WHEN ${event} THEN ${value}::int`),
      sql` `
    )} ELSE 0 END`;
    const result = await tx.execute<{ creator: string; score: string }>(sql`
      SELECT creator, SUM(points) AS score FROM (
        SELECT ${prompts.userId} AS creator, SUM(${points}) AS points
        FROM ${engagementEvents} JOIN ${prompts} ON ${prompts.id} = ${engagementEvents.promptId}
        WHERE ${engagementEvents.month} = ${month} AND ${prompts.status} = 'published'
        GROUP BY ${prompts.userId}, ${prompts.id}
        HAVING COUNT(DISTINCT ${engagementEvents.userId}) >= ${MIN_PEOPLE}
      ) AS per_prompt
      GROUP BY creator ORDER BY creator
    `);
    return result.rows.map((r) => ({ creator: r.creator, score: Number(r.score) }));
  }

  /**
   * Shares out the pool of every finished month that hasn't been yet. Runs when someone looks at
   * their credits, so it needs no scheduled job. The month's row is the lock and the receipt.
   */
  async settlePools(now = new Date()): Promise<void> {
    const current = monthOf(now);
    if (settledUpTo >= current) return;
    const due = await db
      .selectDistinct({ month: engagementEvents.month })
      .from(engagementEvents)
      .leftJoin(creatorPools, eq(creatorPools.month, engagementEvents.month))
      .where(and(lt(engagementEvents.month, current), isNull(creatorPools.month)))
      .orderBy(asc(engagementEvents.month));
    for (const { month } of due) {
      await db.transaction(async (tx) => {
        const [claimed] = await tx
          .insert(creatorPools)
          .values({ month, pool: MONTHLY_POOL })
          .onConflictDoNothing()
          .returning();
        if (!claimed) return;
        for (const { creator, amount } of sharePool(await this.poolScores(month, tx))) {
          if (amount === 0) continue;
          await this.lockCredits(tx, creator);
          await this.moveCredits(tx, creator, amount, "earning", `Creator pool, ${month}`);
        }
      });
    }
    settledUpTo = current;
  }

  async getEarnings(userId: string): Promise<Earnings> {
    const month = monthOf(new Date());
    const mine = and(eq(prompts.userId, userId), eq(prompts.status, "published"), eq(engagementEvents.month, month));
    const [totalEarnings, scores, events, perPrompt] = await Promise.all([
      this.getCreatorEarnings(userId),
      this.poolScores(month),
      db
        .select({ event: engagementEvents.event, people: count() })
        .from(engagementEvents)
        .innerJoin(prompts, eq(prompts.id, engagementEvents.promptId))
        .where(mine)
        .groupBy(engagementEvents.event),
      db
        .select({ id: engagementEvents.promptId })
        .from(engagementEvents)
        .innerJoin(prompts, eq(prompts.id, engagementEvents.promptId))
        .where(mine)
        .groupBy(engagementEvents.promptId)
        .having(sql`COUNT(DISTINCT ${engagementEvents.userId}) >= ${MIN_PEOPLE}`),
    ]);
    return {
      totalEarnings,
      estimate: sharePool(scores).find((s) => s.creator === userId)?.amount ?? 0,
      earningPrompts: perPrompt.length,
      people: Object.fromEntries(events.map((e) => [e.event, e.people])),
    };
  }

  /* ---------- payouts ---------- */

  async getPayoutEligibility(userId: string) {
    const [stats, [runs], user, earnings] = await Promise.all([
      this.getUserStats(userId),
      db
        .select({ people: sql<number>`COUNT(DISTINCT ${engagementEvents.userId})`.mapWith(Number) })
        .from(engagementEvents)
        .innerJoin(prompts, eq(engagementEvents.promptId, prompts.id))
        .where(and(eq(prompts.userId, userId), eq(engagementEvents.event, "run"))),
      this.getUserById(userId),
      this.getCreatorEarnings(userId),
    ]);
    const ageDays = user?.createdAt ? Math.floor((Date.now() - user.createdAt.getTime()) / 86_400_000) : 0;
    const criterion = (required: number, current: number) => ({ required, current, met: current >= required });
    const criteria = {
      publishedPrompts: criterion(3, stats.promptCount),
      totalStars: criterion(50, stats.totalStars),
      peopleWhoRan: criterion(10, runs.people),
      accountAge: { required: 7, currentDays: ageDays, met: ageDays >= 7 },
      totalEarnings: criterion(50, earnings),
    };
    return { ...criteria, isEligible: Object.values(criteria).every((c) => c.met) };
  }

  /** Null when the balance, or what was earned and not yet paid out, doesn't cover it. */
  async createPayout(userId: string, amount: number): Promise<Payout | null> {
    return db.transaction(async (tx) => {
      const balance = await this.lockCredits(tx, userId);
      const [paid] = await tx
        .select({ total: sum(payouts.amount) })
        .from(payouts)
        .where(and(eq(payouts.userId, userId), ne(payouts.status, "failed")));
      const earned = await this.getCreatorEarnings(userId, tx);
      if (amount > balance || amount > earned - paid.total) return null;
      const [payout] = await tx.insert(payouts).values({ userId, amount, status: "pending" }).returning();
      await this.moveCredits(tx, userId, -amount, "usage", `Payout request #${payout.id}`);
      return payout;
    });
  }

  async getPayoutsByUserId(userId: string): Promise<Payout[]> {
    return db.select().from(payouts).where(eq(payouts.userId, userId)).orderBy(desc(payouts.createdAt));
  }

  /* ---------- analytics ---------- */

  async getDashboardAnalytics(userId: string) {
    const DAYS = 30;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const since = new Date(today.getTime() - (DAYS - 1) * 86_400_000);
    const mine = and(eq(prompts.userId, userId), eq(prompts.status, "published"));

    const perDay = (table: typeof stars | typeof promptRuns, only?: SQL) => {
      const day = sql<string>`TO_CHAR(${table.createdAt}, 'YYYY-MM-DD')`;
      return db
        .select({ day, count: count() })
        .from(table)
        .innerJoin(prompts, eq(prompts.id, table.promptId))
        .where(and(mine, gte(table.createdAt, since), only))
        .groupBy(day);
    };

    const [starDays, runDays, topContent, typeBreakdown] = await Promise.all([
      perDay(stars),
      perDay(promptRuns, ne(promptRuns.output, "")), // a failed run has no answer
      db
        .select({ id: prompts.id, title: prompts.title, views: prompts.viewCount })
        .from(prompts)
        .where(mine)
        .orderBy(desc(prompts.viewCount), desc(prompts.id))
        .limit(5),
      db
        .select({ type: prompts.type, count: count() })
        .from(prompts)
        .where(eq(prompts.userId, userId))
        .groupBy(prompts.type)
        .orderBy(desc(count())),
    ]);
    const starsOn = new Map(starDays.map((d) => [d.day, d.count]));
    const runsOn = new Map(runDays.map((d) => [d.day, d.count]));
    const dailyStats = Array.from({ length: DAYS }, (_, i) => {
      const date = new Date(since.getTime() + i * 86_400_000).toISOString().slice(0, 10);
      return { date, stars: starsOn.get(date) ?? 0, runs: runsOn.get(date) ?? 0 };
    });
    return { dailyStats, topContent, typeBreakdown };
  }
}

export const storage = new Storage();
