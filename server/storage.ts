import {
  type Prompt,
  type InsertPrompt,
  type Comment,
  type InsertComment,
  type Collection,
  type InsertCollection,
  type CollectionItem,
  type Star,
  type PromptRun,
  type InsertPromptRun,
  type RunComparison,
  type ComparisonRun,
  type CreditTransaction,
  type InsertCreditTransaction,
  type UserCredit,
  type Payout,
  prompts,
  stars,
  comments,
  collections,
  collectionItems,
  promptRuns,
  runComparisons,
  comparisonRuns,
  creditTransactions,
  userCredits,
  payouts,
} from "@shared/schema";
import { users } from "@shared/models/auth";
import type { User } from "@shared/models/auth";
import { db } from "./db";
import { eq, and, desc, asc, sql, ilike, or, inArray, count } from "drizzle-orm";

export interface IStorage {
  getPromptById(id: number): Promise<Prompt | undefined>;
  getPromptsByUserId(userId: string, includesDrafts?: boolean): Promise<Prompt[]>;
  getFeed(period: string, limit: number, offset: number): Promise<Prompt[]>;
  searchPrompts(query: string, type?: string, sort?: string, tag?: string, limit?: number, offset?: number): Promise<Prompt[]>;
  createPrompt(prompt: InsertPrompt): Promise<Prompt>;
  updatePrompt(id: number, data: Partial<InsertPrompt>): Promise<Prompt | undefined>;
  deletePrompt(id: number): Promise<void>;
  trackEngagement(promptId: number, event: string): Promise<void>;

  toggleStar(userId: string, promptId: number): Promise<boolean>;
  isStarred(userId: string, promptId: number): Promise<boolean>;
  getUserStarredPromptIds(userId: string): Promise<number[]>;

  getCommentsByPromptId(promptId: number): Promise<(Comment & { user?: User })[]>;
  getCommentById(id: number): Promise<Comment | undefined>;
  createComment(comment: InsertComment): Promise<Comment>;
  deleteComment(id: number): Promise<void>;

  getCollectionsByUserId(userId: string): Promise<Collection[]>;
  getCollectionById(id: number): Promise<Collection | undefined>;
  createCollection(collection: InsertCollection): Promise<Collection>;
  updateCollectionName(id: number, name: string): Promise<Collection | undefined>;
  deleteCollection(id: number): Promise<void>;
  addToCollection(collectionId: number, promptId: number): Promise<CollectionItem>;
  removeFromCollection(collectionId: number, promptId: number): Promise<void>;
  getCollectionItems(collectionId: number): Promise<Prompt[]>;
  getOrCreateFavouritesCollection(userId: string): Promise<Collection>;
  getPromptCollectionIds(userId: string, promptId: number): Promise<number[]>;
  isInCollection(collectionId: number, promptId: number): Promise<boolean>;
  getPayoutEligibility(userId: string): Promise<{
    publishedPrompts: { required: number; current: number; met: boolean };
    totalStars: { required: number; current: number; met: boolean };
    promptRunsByOthers: { required: number; current: number; met: boolean };
    accountAge: { required: number; currentDays: number; met: boolean };
    totalEarnings: { required: number; current: number; met: boolean };
    isEligible: boolean;
  }>;

  getUserById(id: string): Promise<User | undefined>;
  getUserStats(userId: string): Promise<{ totalStars: number; totalCopies: number; totalRuns: number; totalViews: number; promptCount: number }>;
  getDashboardStats(userId: string): Promise<{ totalStars: number; totalCopies: number; totalRuns: number; promptCount: number; draftCount: number }>;

  getTrendingTags(limit?: number): Promise<{ tag: string; count: number }[]>;
  getTopCreators(limit?: number): Promise<(User & { totalStars: number })[]>;
  getAllTags(): Promise<string[]>;

  createPromptRun(run: InsertPromptRun): Promise<PromptRun>;
  updatePromptRun(id: number, data: Partial<PromptRun>): Promise<PromptRun | undefined>;
  getPromptRunById(id: number): Promise<PromptRun | undefined>;
  getRunsByUserId(userId: string, limit?: number, offset?: number): Promise<PromptRun[]>;

  createRunComparison(userId: string, title: string): Promise<RunComparison>;
  addComparisonRun(comparisonId: number, runId: number): Promise<ComparisonRun>;
  getComparisonById(id: number): Promise<RunComparison | undefined>;
  getComparisonsByUserId(userId: string, limit?: number): Promise<RunComparison[]>;
  getComparisonRuns(comparisonId: number): Promise<PromptRun[]>;

  getCreditBalance(userId: string): Promise<number>;
  ensureUserCredits(userId: string): Promise<UserCredit>;
  addCredits(userId: string, amount: number, type: string, description: string, stripePaymentId?: string): Promise<CreditTransaction>;
  deductCredits(userId: string, amount: number, description: string): Promise<boolean>;
  getCreditHistory(userId: string, limit?: number): Promise<CreditTransaction[]>;

  getDashboardAnalytics(userId: string): Promise<{
    dailyStats: { date: string; stars: number; runs: number }[];
    topContent: { title: string; views: number }[];
    typeBreakdown: { type: string; count: number }[];
  }>;

  createPayout(userId: string, amount: number): Promise<Payout>;
  getPayoutsByUserId(userId: string): Promise<Payout[]>;
  getCreatorEarnings(userId: string): Promise<number>;
}

export class DatabaseStorage implements IStorage {
  async getPromptById(id: number): Promise<Prompt | undefined> {
    const [prompt] = await db.select().from(prompts).where(eq(prompts.id, id));
    return prompt;
  }

  async getPromptsByUserId(userId: string, includeDrafts = false): Promise<Prompt[]> {
    if (includeDrafts) {
      return db.select().from(prompts).where(eq(prompts.userId, userId)).orderBy(desc(prompts.createdAt));
    }
    return db.select().from(prompts).where(and(eq(prompts.userId, userId), eq(prompts.status, "published"))).orderBy(desc(prompts.createdAt));
  }

  async getFeed(period: string, limit: number, offset: number): Promise<Prompt[]> {
    let dateFilter;
    const now = new Date();

    switch (period) {
      case "today":
        dateFilter = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case "week":
        dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case "month":
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        dateFilter = null;
    }

    const scoreExpr = sql`(${prompts.starCount} * 10 + ${prompts.copyCount} * 5 + ${prompts.downloadCount} * 5 + ${prompts.runCount} * 15 + ${prompts.viewCount} + ${prompts.shareCount} * 3)`;

    if (dateFilter) {
      return db
        .select()
        .from(prompts)
        .where(
          and(
            eq(prompts.status, "published"),
            sql`${prompts.publishedAt} >= ${dateFilter}`
          )
        )
        .orderBy(desc(scoreExpr))
        .limit(limit)
        .offset(offset);
    }

    return db
      .select()
      .from(prompts)
      .where(eq(prompts.status, "published"))
      .orderBy(desc(scoreExpr))
      .limit(limit)
      .offset(offset);
  }

  async searchPrompts(query: string, type?: string, sort?: string, tag?: string, limit = 20, offset = 0): Promise<Prompt[]> {
    const conditions = [eq(prompts.status, "published")];

    if (query) {
      conditions.push(
        or(
          ilike(prompts.title, `%${query}%`),
          ilike(prompts.description, `%${query}%`),
          ilike(prompts.content, `%${query}%`)
        )!
      );
    }

    if (type && type !== "all") {
      conditions.push(eq(prompts.type, type));
    }

    if (tag) {
      conditions.push(sql`${tag} = ANY(${prompts.tags})`);
    }

    let orderBy;
    switch (sort) {
      case "newest":
        orderBy = desc(prompts.publishedAt);
        break;
      case "most-starred":
        orderBy = desc(prompts.starCount);
        break;
      case "most-used":
        orderBy = desc(sql`${prompts.copyCount} + ${prompts.downloadCount} + ${prompts.runCount}`);
        break;
      default:
        orderBy = desc(sql`(${prompts.starCount} * 10 + ${prompts.copyCount} * 5 + ${prompts.viewCount})`);
    }

    return db
      .select()
      .from(prompts)
      .where(and(...conditions))
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset);
  }

  async createPrompt(prompt: InsertPrompt): Promise<Prompt> {
    const [created] = await db.insert(prompts).values({
      ...prompt,
      publishedAt: prompt.status === "published" ? new Date() : null,
    }).returning();
    return created;
  }

  async updatePrompt(id: number, data: Partial<InsertPrompt>): Promise<Prompt | undefined> {
    const updateData: any = { ...data, updatedAt: new Date() };
    if (data.status === "published") {
      const existing = await this.getPromptById(id);
      if (existing && !existing.publishedAt) {
        updateData.publishedAt = new Date();
      }
    }
    const [updated] = await db.update(prompts).set(updateData).where(eq(prompts.id, id)).returning();
    return updated;
  }

  async deletePrompt(id: number): Promise<void> {
    await db.delete(prompts).where(eq(prompts.id, id));
  }

  async trackEngagement(promptId: number, event: string): Promise<void> {
    const columnMap: Record<string, any> = {
      view: prompts.viewCount,
      copy: prompts.copyCount,
      download: prompts.downloadCount,
      run: prompts.runCount,
      share: prompts.shareCount,
    };
    const column = columnMap[event];
    if (column) {
      await db.update(prompts).set({ [event + "Count"]: sql`${column} + 1` }).where(eq(prompts.id, promptId));
    }
  }

  async toggleStar(userId: string, promptId: number): Promise<boolean> {
    const [existing] = await db.select().from(stars).where(and(eq(stars.userId, userId), eq(stars.promptId, promptId)));
    if (existing) {
      await db.delete(stars).where(eq(stars.id, existing.id));
      await db.update(prompts).set({ starCount: sql`${prompts.starCount} - 1` }).where(eq(prompts.id, promptId));
      return false;
    } else {
      await db.insert(stars).values({ userId, promptId });
      await db.update(prompts).set({ starCount: sql`${prompts.starCount} + 1` }).where(eq(prompts.id, promptId));
      return true;
    }
  }

  async isStarred(userId: string, promptId: number): Promise<boolean> {
    const [existing] = await db.select().from(stars).where(and(eq(stars.userId, userId), eq(stars.promptId, promptId)));
    return !!existing;
  }

  async getUserStarredPromptIds(userId: string): Promise<number[]> {
    const result = await db.select({ promptId: stars.promptId }).from(stars).where(eq(stars.userId, userId));
    return result.map((r) => r.promptId);
  }

  async getCommentsByPromptId(promptId: number): Promise<(Comment & { user?: User })[]> {
    const result = await db
      .select({
        id: comments.id,
        userId: comments.userId,
        promptId: comments.promptId,
        parentId: comments.parentId,
        content: comments.content,
        isDeleted: comments.isDeleted,
        createdAt: comments.createdAt,
        userName: users.firstName,
        userLastName: users.lastName,
        userImage: users.profileImageUrl,
      })
      .from(comments)
      .leftJoin(users, eq(comments.userId, users.id))
      .where(eq(comments.promptId, promptId))
      .orderBy(asc(comments.createdAt));

    return result.map((r) => ({
      id: r.id,
      userId: r.userId,
      promptId: r.promptId,
      parentId: r.parentId,
      content: r.isDeleted ? null : r.content,
      isDeleted: r.isDeleted,
      createdAt: r.createdAt,
      user: r.isDeleted
        ? undefined
        : r.userName
          ? {
              id: r.userId,
              email: null,
              firstName: r.userName,
              lastName: r.userLastName,
              profileImageUrl: r.userImage,
              createdAt: null,
              updatedAt: null,
            }
          : undefined,
    })) as any;
  }

  async getCommentById(id: number): Promise<Comment | undefined> {
    const [comment] = await db.select().from(comments).where(eq(comments.id, id));
    return comment;
  }

  async createComment(comment: InsertComment): Promise<Comment> {
    const [created] = await db.insert(comments).values(comment).returning();
    return created;
  }

  async deleteComment(id: number): Promise<void> {
    const replies = await db
      .select({ id: comments.id })
      .from(comments)
      .where(eq(comments.parentId, id));

    if (replies.length > 0) {
      await db.update(comments).set({ isDeleted: true }).where(eq(comments.id, id));
    } else {
      await db.delete(comments).where(eq(comments.id, id));
    }
  }

  async getCollectionsByUserId(userId: string): Promise<Collection[]> {
    await this.getOrCreateFavouritesCollection(userId);
    return db.select().from(collections).where(eq(collections.userId, userId)).orderBy(desc(collections.isDefault), desc(collections.createdAt));
  }

  async getCollectionById(id: number): Promise<Collection | undefined> {
    const [collection] = await db.select().from(collections).where(eq(collections.id, id));
    return collection;
  }

  async createCollection(collection: InsertCollection): Promise<Collection> {
    const [created] = await db.insert(collections).values(collection).returning();
    return created;
  }

  async updateCollectionName(id: number, name: string): Promise<Collection | undefined> {
    const [updated] = await db.update(collections).set({ name }).where(eq(collections.id, id)).returning();
    return updated;
  }

  async deleteCollection(id: number): Promise<void> {
    await db.delete(collectionItems).where(eq(collectionItems.collectionId, id));
    await db.delete(collections).where(eq(collections.id, id));
  }

  async addToCollection(collectionId: number, promptId: number): Promise<CollectionItem> {
    const [item] = await db.insert(collectionItems).values({ collectionId, promptId }).returning();
    return item;
  }

  async removeFromCollection(collectionId: number, promptId: number): Promise<void> {
    await db.delete(collectionItems).where(and(eq(collectionItems.collectionId, collectionId), eq(collectionItems.promptId, promptId)));
  }

  async getCollectionItems(collectionId: number): Promise<Prompt[]> {
    const items = await db
      .select({ promptId: collectionItems.promptId })
      .from(collectionItems)
      .where(eq(collectionItems.collectionId, collectionId));
    if (items.length === 0) return [];
    return db.select().from(prompts).where(inArray(prompts.id, items.map((i) => i.promptId)));
  }

  async getOrCreateFavouritesCollection(userId: string): Promise<Collection> {
    const [existing] = await db.select().from(collections).where(and(eq(collections.userId, userId), eq(collections.isDefault, true)));
    if (existing) return existing;
    const [created] = await db.insert(collections).values({ userId, name: "Favourites", isDefault: true }).returning();
    return created;
  }

  async getPromptCollectionIds(userId: string, promptId: number): Promise<number[]> {
    const result = await db
      .select({ collectionId: collectionItems.collectionId })
      .from(collectionItems)
      .innerJoin(collections, eq(collections.id, collectionItems.collectionId))
      .where(and(eq(collections.userId, userId), eq(collectionItems.promptId, promptId)));
    return result.map((r) => r.collectionId);
  }

  async isInCollection(collectionId: number, promptId: number): Promise<boolean> {
    const [existing] = await db.select().from(collectionItems).where(and(eq(collectionItems.collectionId, collectionId), eq(collectionItems.promptId, promptId)));
    return !!existing;
  }

  async getPayoutEligibility(userId: string) {
    const publishedResult = await db.select({ count: sql<number>`COUNT(*)` }).from(prompts).where(and(eq(prompts.userId, userId), eq(prompts.status, "published")));
    const publishedCount = Number(publishedResult[0]?.count || 0);

    const starsResult = await db.select({ total: sql<number>`COALESCE(SUM(${prompts.starCount}), 0)` }).from(prompts).where(and(eq(prompts.userId, userId), eq(prompts.status, "published")));
    const totalStarsCount = Number(starsResult[0]?.total || 0);

    const runsResult = await db.select({ count: sql<number>`COUNT(*)` }).from(promptRuns).innerJoin(prompts, eq(promptRuns.promptId, prompts.id)).where(and(eq(prompts.userId, userId), sql`${promptRuns.userId} != ${userId}`));
    const runsByOthers = Number(runsResult[0]?.count || 0);

    const user = await this.getUserById(userId);
    const accountAgeDays = user?.createdAt ? Math.floor((Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24)) : 0;

    const totalEarnings = await this.getCreatorEarnings(userId);

    const criteria = {
      publishedPrompts: { required: 3, current: publishedCount, met: publishedCount >= 3 },
      totalStars: { required: 50, current: totalStarsCount, met: totalStarsCount >= 50 },
      promptRunsByOthers: { required: 10, current: runsByOthers, met: runsByOthers >= 10 },
      accountAge: { required: 7, currentDays: accountAgeDays, met: accountAgeDays >= 7 },
      totalEarnings: { required: 50, current: totalEarnings, met: totalEarnings >= 50 },
    };

    return {
      ...criteria,
      isEligible: criteria.publishedPrompts.met && criteria.totalStars.met && criteria.promptRunsByOthers.met && criteria.accountAge.met && criteria.totalEarnings.met,
    };
  }

  async getUserById(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserStats(userId: string): Promise<{ totalStars: number; totalCopies: number; totalRuns: number; totalViews: number; promptCount: number }> {
    const result = await db
      .select({
        totalStars: sql<number>`COALESCE(SUM(${prompts.starCount}), 0)`,
        totalCopies: sql<number>`COALESCE(SUM(${prompts.copyCount}), 0)`,
        totalRuns: sql<number>`COALESCE(SUM(${prompts.runCount}), 0)`,
        totalViews: sql<number>`COALESCE(SUM(${prompts.viewCount}), 0)`,
        promptCount: sql<number>`COUNT(*)`,
      })
      .from(prompts)
      .where(and(eq(prompts.userId, userId), eq(prompts.status, "published")));
    return result[0] || { totalStars: 0, totalCopies: 0, totalRuns: 0, totalViews: 0, promptCount: 0 };
  }

  async getDashboardStats(userId: string): Promise<{ totalStars: number; totalCopies: number; totalRuns: number; promptCount: number; draftCount: number }> {
    const published = await db
      .select({
        totalStars: sql<number>`COALESCE(SUM(${prompts.starCount}), 0)`,
        totalCopies: sql<number>`COALESCE(SUM(${prompts.copyCount}), 0)`,
        totalRuns: sql<number>`COALESCE(SUM(${prompts.runCount}), 0)`,
        promptCount: sql<number>`COUNT(*)`,
      })
      .from(prompts)
      .where(and(eq(prompts.userId, userId), eq(prompts.status, "published")));

    const drafts = await db
      .select({ draftCount: sql<number>`COUNT(*)` })
      .from(prompts)
      .where(and(eq(prompts.userId, userId), eq(prompts.status, "draft")));

    return {
      ...(published[0] || { totalStars: 0, totalCopies: 0, totalRuns: 0, promptCount: 0 }),
      draftCount: Number(drafts[0]?.draftCount || 0),
    };
  }

  async getTrendingTags(limit = 10): Promise<{ tag: string; count: number }[]> {
    const result = await db.execute(sql`
      SELECT unnest(tags) as tag, COUNT(*) as count
      FROM prompts
      WHERE status = 'published'
      GROUP BY tag
      ORDER BY count DESC
      LIMIT ${limit}
    `);
    return (result.rows as any[]).map((r) => ({ tag: r.tag, count: Number(r.count) }));
  }

  async getTopCreators(limit = 5): Promise<(User & { totalStars: number })[]> {
    const result = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImageUrl: users.profileImageUrl,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        totalStars: sql<number>`COALESCE(SUM(${prompts.starCount}), 0)`,
      })
      .from(users)
      .innerJoin(prompts, and(eq(prompts.userId, users.id), eq(prompts.status, "published")))
      .groupBy(users.id)
      .orderBy(desc(sql`COALESCE(SUM(${prompts.starCount}), 0)`))
      .limit(limit);
    return result as any;
  }

  async getAllTags(): Promise<string[]> {
    const result = await db.execute(sql`
      SELECT DISTINCT unnest(tags) as tag
      FROM prompts
      WHERE status = 'published'
      ORDER BY tag
    `);
    return (result.rows as any[]).map((r) => r.tag);
  }

  async createPromptRun(run: InsertPromptRun): Promise<PromptRun> {
    const [created] = await db.insert(promptRuns).values(run).returning();
    return created;
  }

  async updatePromptRun(id: number, data: Partial<PromptRun>): Promise<PromptRun | undefined> {
    const [updated] = await db.update(promptRuns).set(data).where(eq(promptRuns.id, id)).returning();
    return updated;
  }

  async getPromptRunById(id: number): Promise<PromptRun | undefined> {
    const [run] = await db.select().from(promptRuns).where(eq(promptRuns.id, id));
    return run;
  }

  async getRunsByUserId(userId: string, limit = 20, offset = 0): Promise<PromptRun[]> {
    return db.select().from(promptRuns).where(eq(promptRuns.userId, userId)).orderBy(desc(promptRuns.createdAt)).limit(limit).offset(offset);
  }

  async createRunComparison(userId: string, title: string): Promise<RunComparison> {
    const [created] = await db.insert(runComparisons).values({ userId, title }).returning();
    return created;
  }

  async addComparisonRun(comparisonId: number, runId: number): Promise<ComparisonRun> {
    const [created] = await db.insert(comparisonRuns).values({ comparisonId, runId }).returning();
    return created;
  }

  async getComparisonById(id: number): Promise<RunComparison | undefined> {
    const [comparison] = await db.select().from(runComparisons).where(eq(runComparisons.id, id));
    return comparison;
  }

  async getComparisonsByUserId(userId: string, limit = 20): Promise<RunComparison[]> {
    return db.select().from(runComparisons).where(eq(runComparisons.userId, userId)).orderBy(desc(runComparisons.createdAt)).limit(limit);
  }

  async getComparisonRuns(comparisonId: number): Promise<PromptRun[]> {
    const items = await db.select({ runId: comparisonRuns.runId }).from(comparisonRuns).where(eq(comparisonRuns.comparisonId, comparisonId));
    if (items.length === 0) return [];
    return db.select().from(promptRuns).where(inArray(promptRuns.id, items.map((i) => i.runId)));
  }

  async getCreditBalance(userId: string): Promise<number> {
    const [record] = await db.select().from(userCredits).where(eq(userCredits.userId, userId));
    return record?.balance ?? 0;
  }

  async ensureUserCredits(userId: string): Promise<UserCredit> {
    const [existing] = await db.select().from(userCredits).where(eq(userCredits.userId, userId));
    if (existing) return existing;
    const [created] = await db.insert(userCredits).values({ userId, balance: 20 }).returning();
    await db.insert(creditTransactions).values({ userId, type: "bonus", amount: 20, description: "Welcome bonus credits" });
    return created;
  }

  async addCredits(userId: string, amount: number, type: string, description: string, stripePaymentId?: string): Promise<CreditTransaction> {
    await this.ensureUserCredits(userId);
    await db.update(userCredits).set({ balance: sql`${userCredits.balance} + ${amount}`, updatedAt: new Date() }).where(eq(userCredits.userId, userId));
    const [tx] = await db.insert(creditTransactions).values({ userId, type, amount, description, stripePaymentId: stripePaymentId || null }).returning();
    return tx;
  }

  async deductCredits(userId: string, amount: number, description: string): Promise<boolean> {
    await this.ensureUserCredits(userId);
    const balance = await this.getCreditBalance(userId);
    if (balance < amount) return false;
    await db.update(userCredits).set({ balance: sql`${userCredits.balance} - ${amount}`, updatedAt: new Date() }).where(eq(userCredits.userId, userId));
    await db.insert(creditTransactions).values({ userId, type: "usage", amount: -amount, description });
    return true;
  }

  async getCreditHistory(userId: string, limit = 50): Promise<CreditTransaction[]> {
    return db.select().from(creditTransactions).where(eq(creditTransactions.userId, userId)).orderBy(desc(creditTransactions.createdAt)).limit(limit);
  }

  async getDashboardAnalytics(userId: string): Promise<{
    dailyStats: { date: string; stars: number; runs: number }[];
    topContent: { title: string; views: number }[];
    typeBreakdown: { type: string; count: number }[];
  }> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const userPromptIds = await db
      .select({ id: prompts.id })
      .from(prompts)
      .where(and(eq(prompts.userId, userId), eq(prompts.status, "published")));
    const promptIds = userPromptIds.map((p) => p.id);

    const dateMap: Record<string, { stars: number; runs: number }> = {};
    for (let i = 0; i < 30; i++) {
      const d = new Date();
      d.setDate(d.getDate() - (29 - i));
      const key = d.toISOString().split("T")[0];
      dateMap[key] = { stars: 0, runs: 0 };
    }

    if (promptIds.length > 0) {
      const starsByDay = await db
        .select({
          day: sql<string>`TO_CHAR(${stars.createdAt}, 'YYYY-MM-DD')`,
          count: sql<number>`COUNT(*)`,
        })
        .from(stars)
        .where(
          and(
            inArray(stars.promptId, promptIds),
            sql`${stars.createdAt} >= ${thirtyDaysAgo}`
          )
        )
        .groupBy(sql`TO_CHAR(${stars.createdAt}, 'YYYY-MM-DD')`);

      for (const row of starsByDay) {
        if (dateMap[row.day]) {
          dateMap[row.day].stars = Number(row.count);
        }
      }

      const runsByDay = await db
        .select({
          day: sql<string>`TO_CHAR(${promptRuns.createdAt}, 'YYYY-MM-DD')`,
          count: sql<number>`COUNT(*)`,
        })
        .from(promptRuns)
        .where(
          and(
            inArray(promptRuns.promptId, promptIds),
            sql`${promptRuns.createdAt} >= ${thirtyDaysAgo}`
          )
        )
        .groupBy(sql`TO_CHAR(${promptRuns.createdAt}, 'YYYY-MM-DD')`);

      for (const row of runsByDay) {
        if (dateMap[row.day]) {
          dateMap[row.day].runs = Number(row.count);
        }
      }
    }

    const dailyStats = Object.entries(dateMap).map(([date, vals]) => ({
      date,
      ...vals,
    }));

    const topContent = promptIds.length > 0
      ? await db
          .select({ title: prompts.title, views: prompts.viewCount })
          .from(prompts)
          .where(and(eq(prompts.userId, userId), eq(prompts.status, "published")))
          .orderBy(desc(prompts.viewCount))
          .limit(5)
      : [];

    const typeBreakdownRaw = await db
      .select({
        type: prompts.type,
        count: sql<number>`COUNT(*)`,
      })
      .from(prompts)
      .where(eq(prompts.userId, userId))
      .groupBy(prompts.type);

    const typeBreakdown = typeBreakdownRaw.map((r) => ({
      type: r.type === "persona" ? "Agent Personas" : r.type === "prompt" ? "Prompts" : r.type,
      count: Number(r.count),
    }));

    return { dailyStats, topContent, typeBreakdown };
  }

  async createPayout(userId: string, amount: number): Promise<Payout> {
    const [payout] = await db.insert(payouts).values({ userId, amount, status: "pending" }).returning();
    await this.deductCredits(userId, amount, `Payout request #${payout.id}`);
    return payout;
  }

  async getPayoutsByUserId(userId: string): Promise<Payout[]> {
    return db.select().from(payouts).where(eq(payouts.userId, userId)).orderBy(desc(payouts.createdAt));
  }

  async getCreatorEarnings(userId: string): Promise<number> {
    const result = await db.select({ total: sql<number>`COALESCE(SUM(${creditTransactions.amount}), 0)` }).from(creditTransactions).where(and(eq(creditTransactions.userId, userId), eq(creditTransactions.type, "earning")));
    return Number(result[0]?.total || 0);
  }
}

export const storage = new DatabaseStorage();
