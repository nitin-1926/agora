import { createHash, randomInt } from "crypto";
import { eq } from "drizzle-orm";
import { users, type User } from "@shared/schema";
import { db } from "./db";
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