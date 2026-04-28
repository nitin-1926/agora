import { eq } from "drizzle-orm";
import { users } from "@shared/schema";
import { db } from "./db";
import { isUniqueViolation } from "./storage";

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