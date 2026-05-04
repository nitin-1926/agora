import { lt, sql } from "drizzle-orm";
import { rateLimits } from "@shared/schema";
import { db } from "./db";
import { HttpError } from "./http";

/**
 * Counts one hit against `key` and says whether it is within `max` per window.
 * Lives in Postgres because serverless instances don't share memory.
 */
export async function withinLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowSeconds * 1000);
  const expired = lt(rateLimits.resetAt, now);
  try {
    const [row] = await db
      .insert(rateLimits)
      .values({ key: key.slice(0, 200), count: 1, resetAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${expired} THEN 1 ELSE ${rateLimits.count} + 1 END`,
          resetAt: sql`CASE WHEN ${expired} THEN excluded.reset_at ELSE ${rateLimits.resetAt} END`,
        },
      })
      .returning({ count: rateLimits.count });
    // ponytail: occasional sweep instead of a scheduled job; add one if the table grows.
    if (Math.random() < 0.01) await db.delete(rateLimits).where(expired);
    return row.count <= max;
  } catch (err) {
    // A broken limiter must not lock everyone out of signing in.
    console.error("Rate limiter unavailable:", err);
    return true;
  }
}

export async function enforceLimit(key: string, max: number, windowSeconds: number, message: string) {
  if (!(await withinLimit(key, max, windowSeconds))) throw new HttpError(429, message);
}
