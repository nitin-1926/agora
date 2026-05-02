import { createHash, randomInt } from "crypto";
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import { emailVerificationChallenges as challenges, users, type User } from "@shared/schema";
import { db } from "./db";
import { sendCode } from "./mail";
import { isUniqueViolation } from "./storage";

const CODE_MINUTES = 15;
const MAX_ATTEMPTS = 8;
const RESEND_SECONDS = 60;

const normalize = (email: string) => email.trim().toLowerCase();
const hashCode = (code: string) => createHash("sha256").update(code.trim()).digest("hex");

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const [row] = await db.select().from(users).where(eq(users.email, normalize(email)));
  return row;
}

/** Null when the email or the handle was taken in the meantime. */
export async function createUser(email: string, handle: string): Promise<User | null> {
  try {
    const [row] = await db.insert(users).values({ email: normalize(email), handle }).returning();
    return row;
  } catch (err) {
    if (isUniqueViolation(err)) return null;
    throw err;
  }
}

/** False when someone else has it. */
export async function claimHandle(userId: string, handle: string): Promise<boolean> {
  try {
    await db.update(users).set({ handle }).where(eq(users.id, userId));
    return true;
  } catch (err) {
    if (isUniqueViolation(err)) return false;
    throw err;
  }
}

/** Older accounts have no handle. The email is never used as a source: handles are public. */
export async function ensureHandle(user: { id: string; handle: string | null; firstName: string | null; lastName: string | null }): Promise<string> {
  if (user.handle) return user.handle;
  const name = `${user.firstName ?? ""}${user.lastName ?? ""}`.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24);
  const base = name.length >= 3 ? name : "user";
  for (let attempt = 0; ; attempt++) {
    const handle = attempt === 0 && base !== "user" ? base : `${base}_${randomInt(10_000, 1_000_000)}`;
    if (await claimHandle(user.id, handle)) return handle;
    if (attempt >= 5) throw new Error("Could not find a free handle");
  }
}

/**
 * Emails a one-time code that proves control of the address. The same code confirms a
 * new account or authorises a password reset. Asking again within a minute sends nothing.
 */
export async function issueCode(user: User): Promise<void> {
  const [latest] = await db
    .select({ createdAt: challenges.createdAt })
    .from(challenges)
    .where(eq(challenges.userId, user.id))
    .orderBy(desc(challenges.id))
    .limit(1);
  if (latest && Date.now() - latest.createdAt.getTime() < RESEND_SECONDS * 1000) return;

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const [challenge] = await db
    .insert(challenges)
    .values({
      userId: user.id,
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000),
      createdAt: new Date(),
    })
    .returning({ id: challenges.id });
  try {
    await sendCode(user.email!, code, CODE_MINUTES);
  } catch (err) {
    // Undelivered: drop it, so the cooldown doesn't block the next try.
    await db.delete(challenges).where(eq(challenges.id, challenge.id));
    throw err;
  }
}

/** Uses up one attempt on the latest code. On a match every code for the user is spent. */
export async function redeemCode(email: string, code: string): Promise<User | null> {
  const user = await getUserByEmail(email);
  if (!user) return null;
  const [latest] = await db
    .select({ id: challenges.id })
    .from(challenges)
    .where(eq(challenges.userId, user.id))
    .orderBy(desc(challenges.id))
    .limit(1);
  if (!latest) return null;
  // Claim the attempt before comparing, so parallel guesses can't share one.
  const [claimed] = await db
    .update(challenges)
    .set({ attempts: sql`${challenges.attempts} + 1` })
    .where(
      and(
        eq(challenges.id, latest.id),
        lt(challenges.attempts, MAX_ATTEMPTS),
        gt(challenges.expiresAt, new Date())
      )
    )
    .returning({ codeHash: challenges.codeHash });
  if (claimed?.codeHash !== hashCode(code)) return null;
  // Only one request can delete the row, so only one can redeem the code.
  const spent = await db.delete(challenges).where(eq(challenges.userId, user.id)).returning({ id: challenges.id });
  return spent.some((c) => c.id === latest.id) ? user : null;
}

export async function confirmUser(userId: string, passwordHash?: string): Promise<void> {
  await db
    .update(users)
    .set({ emailVerified: true, updatedAt: new Date(), ...(passwordHash && { passwordHash }) })
    .where(eq(users.id, userId));
}
